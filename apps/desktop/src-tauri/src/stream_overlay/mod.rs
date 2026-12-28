//! Loopback HTTP relay for the OBS stream overlay.
//!
//! The webview composes the overlay snapshot and publishes it here; this
//! module never reads it beyond "valid JSON". The page, its feed and the vote
//! callback are all same-origin, so there are no CORS headers: the token in the
//! URL the user pastes into OBS is the only credential.

use crate::app_runtime::AppHandle;
use crate::errors::Error;
use futures::stream;
use http_body_util::combinators::BoxBody;
use http_body_util::{BodyExt, Empty, Full, Limited, StreamBody};
use hyper::body::{Bytes, Frame, Incoming};
use hyper::header::{CACHE_CONTROL, CONTENT_TYPE, HeaderValue, X_CONTENT_TYPE_OPTIONS};
use hyper::server::conn::http1;
use hyper::service::service_fn;
use hyper::{Method, Request, Response, StatusCode};
use hyper_util::rt::{TokioIo, TokioTimer};
use serde::{Deserialize, Serialize};
use std::convert::Infallible;
use std::net::{Ipv4Addr, SocketAddr, SocketAddrV4};
use std::sync::atomic::{AtomicUsize, Ordering};
use std::sync::{Arc, LazyLock};
use std::time::Duration;
use tauri::Emitter;
use tokio::net::{TcpListener, TcpStream};
use tokio::sync::{OwnedSemaphorePermit, Semaphore, watch};
use tokio::task::JoinSet;
use tokio::time::{Instant, Interval, interval_at};
use ts_rs::TS;

/// Distinct from Grimoire's 43110-43114 and the forge bridge's 43120-43124.
const OVERLAY_PORTS: [u16; 5] = [43130, 43131, 43132, 43133, 43134];
/// The second one keeps an OBS link made while another program held the first
/// port working once it is free again.
/// shortcut: a link made next to a second copy of the app is on a later port and
/// still breaks; remember the port if that turns up.
const LISTENED_PORTS: usize = 2;

const MAX_STATE_BYTES: usize = 64 * 1024;
const MAX_VOTE_BYTES: usize = 1024;
const MAX_VOTE_ID_CHARS: usize = 64;
const MAX_VOTE_OPTIONS: usize = 4;
const TOKEN_CHARS: std::ops::RangeInclusive<usize> = 43..=128;

/// Long enough to stay quiet, short enough that OBS's browser never drops an
/// idle feed.
const KEEPALIVE: Duration = Duration::from_secs(15);
const KEEPALIVE_FRAME: &str = ": keepalive\n\n";

/// For one request's headers, and for an idle connection to send the next one.
const HEADER_TIMEOUT: Duration = Duration::from_secs(30);
/// Each OBS source holds its feed for as long as it is open, plus a few short
/// requests.
const MAX_CONNECTIONS: usize = 256;

const TOKEN_HEADER: &str = "x-overlay-token";
const START_VOTE_PATH: &str = "/api/start-vote";
const VOTE_EVENT: &str = "stream-overlay-vote";
const START_VOTE_EVENT: &str = "stream-overlay-start-vote";
const JSON: &str = "application/json";

const PAGE_HTML: &str = include_str!("page/overlay.html");
const PAGE_JS: &str = include_str!("page/overlay.js");
const PAGE_CSS: &str = include_str!("page/overlay.css");

type OverlayBody = BoxBody<Bytes, Infallible>;

#[derive(Debug, Clone, Serialize, TS)]
#[ts(export, rename_all = "camelCase")]
#[serde(rename_all = "camelCase")]
pub struct StreamOverlayStatus {
  pub port: u16,
  /// False when the first port was taken, so URLs saved in OBS may be stale.
  pub preferred_port: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize, TS)]
#[ts(export, rename_all = "camelCase")]
#[serde(rename_all = "camelCase")]
pub struct StreamOverlayVote {
  pub vote_id: String,
  pub option: u8,
  pub tallies: Vec<u32>,
  /// The count so far while chat is still voting; never applied.
  #[serde(default)]
  pub partial: bool,
}

/// Outlives the server so a snapshot published before `start` is served.
static SNAPSHOT: LazyLock<watch::Sender<Option<String>>> =
  LazyLock::new(|| watch::Sender::new(None));

struct Running {
  port: u16,
  token: watch::Sender<String>,
  shutdown: watch::Sender<bool>,
  loops: JoinSet<()>,
}

static SERVER: tokio::sync::Mutex<Option<Running>> = tokio::sync::Mutex::const_new(None);

#[derive(Clone)]
struct Relay {
  port: u16,
  token: watch::Receiver<String>,
  shutdown: watch::Receiver<bool>,
  app_handle: AppHandle,
}

fn status_for(port: u16) -> StreamOverlayStatus {
  StreamOverlayStatus {
    port,
    preferred_port: port == OVERLAY_PORTS[0],
  }
}

fn valid_token(token: &str) -> bool {
  TOKEN_CHARS.contains(&token.len())
    && token
      .bytes()
      .all(|byte| byte.is_ascii_alphanumeric() || byte == b'-' || byte == b'_')
}

fn token_matches(expected: &str, given: Option<&str>) -> bool {
  let Some(given) = given else {
    return false;
  };
  let (expected, given) = (expected.as_bytes(), given.as_bytes());
  !expected.is_empty()
    && expected.len() == given.len()
    && expected
      .iter()
      .zip(given)
      .fold(0u8, |diff, (left, right)| diff | (left ^ right))
      == 0
}

/// Open overlay pages that count chat's votes: the full overlay or the vote
/// widget's own page, outside demo mode. Other widget pages ignore votes.
static VOTE_PAGES: AtomicUsize = AtomicUsize::new(0);

fn vote_pages() -> usize {
  VOTE_PAGES.load(Ordering::Relaxed)
}

/// Holds one count in `VOTE_PAGES` for as long as its page's feed is open.
struct VotePage;

impl VotePage {
  fn open() -> Self {
    VOTE_PAGES.fetch_add(1, Ordering::Relaxed);
    Self
  }
}

impl Drop for VotePage {
  fn drop(&mut self) {
    VOTE_PAGES.fetch_sub(1, Ordering::Relaxed);
  }
}

/// A page says it counts votes with `votes=1` on its event feed.
fn counts_votes(query: Option<&str>) -> bool {
  query.is_some_and(|query| query.split('&').any(|pair| pair == "votes=1"))
}

/// Tokens are base64url, so the value needs no percent decoding.
fn query_token(query: Option<&str>) -> Option<&str> {
  query?.split('&').find_map(|pair| pair.strip_prefix("t="))
}

/// Requires a loopback literal, which is what stops a DNS rebind.
fn host_is_loopback(host: Option<&str>) -> bool {
  let Some(host) = host else {
    return false;
  };
  let hostname = match host.rsplit_once(':') {
    Some((name, port)) if !port.is_empty() && port.bytes().all(|byte| byte.is_ascii_digit()) => {
      name
    }
    _ => host,
  };
  hostname == "127.0.0.1" || hostname == "[::1]"
}

fn parse_vote(body: &[u8]) -> Option<StreamOverlayVote> {
  let vote: StreamOverlayVote = serde_json::from_slice(body).ok()?;
  let valid = (1..=MAX_VOTE_ID_CHARS).contains(&vote.vote_id.chars().count())
    && (1..=MAX_VOTE_OPTIONS).contains(&vote.tallies.len())
    && usize::from(vote.option) < vote.tallies.len();
  valid.then_some(vote)
}

/// Compact JSON never holds a raw newline, so one `data:` line carries it.
fn sse_data(snapshot: Option<&str>) -> String {
  format!("data: {}\n\n", snapshot.unwrap_or("null"))
}

fn compact_state(state: &str) -> Result<String, Error> {
  if state.len() > MAX_STATE_BYTES {
    return Err(Error::InvalidInput(
      "Stream overlay state is too large".to_string(),
    ));
  }
  let value: serde_json::Value = serde_json::from_str(state)
    .map_err(|error| Error::InvalidInput(format!("Stream overlay state is not JSON: {error}")))?;
  Ok(value.to_string())
}

struct RequestParts<'a> {
  method: &'a Method,
  path: &'a str,
  query: Option<&'a str>,
  host: Option<&'a str>,
  origin: Option<&'a str>,
  overlay_token: Option<&'a str>,
  fetch_site: Option<&'a str>,
}

/// Split from the response building so the trust rules can be tested without
/// a socket.
#[derive(Debug, PartialEq, Eq)]
enum Decision {
  Reject(StatusCode, &'static str),
  Asset {
    content_type: &'static str,
    body: &'static str,
  },
  State,
  Events,
  Vote,
  StartVote,
}

const BAD_TOKEN: Decision = Decision::Reject(StatusCode::UNAUTHORIZED, "BAD_TOKEN");

fn classify(request: &RequestParts<'_>, token: &str, port: u16) -> Decision {
  if !host_is_loopback(request.host) {
    return Decision::Reject(StatusCode::FORBIDDEN, "BAD_HOST");
  }

  let query_token_ok = || token_matches(token, query_token(request.query));
  match (request.method, request.path) {
    (&Method::GET, "/") => Decision::Asset {
      content_type: "text/html; charset=utf-8",
      body: PAGE_HTML,
    },
    (&Method::GET, "/overlay.js") => Decision::Asset {
      content_type: "text/javascript; charset=utf-8",
      body: PAGE_JS,
    },
    (&Method::GET, "/overlay.css") => Decision::Asset {
      content_type: "text/css; charset=utf-8",
      body: PAGE_CSS,
    },
    (&Method::GET, "/api/state") if query_token_ok() => Decision::State,
    (&Method::GET, "/api/events") if query_token_ok() => Decision::Events,
    (&Method::GET, "/api/state" | "/api/events") => BAD_TOKEN,
    (&Method::GET, START_VOTE_PATH) => {
      // A Stream Deck can only send a plain GET, so a web page that learned the
      // token could too: browsers name the page's site in this header.
      if request.fetch_site.is_some_and(|site| site != "none") {
        Decision::Reject(StatusCode::FORBIDDEN, "BAD_ORIGIN")
      } else if !query_token_ok() {
        BAD_TOKEN
      } else {
        Decision::StartVote
      }
    }
    (&Method::POST, "/api/vote") => {
      let page_origin = format!("http://127.0.0.1:{port}");
      if request.origin != Some(page_origin.as_str()) {
        Decision::Reject(StatusCode::FORBIDDEN, "BAD_ORIGIN")
      } else if !token_matches(token, request.overlay_token) {
        BAD_TOKEN
      } else {
        Decision::Vote
      }
    }
    _ => Decision::Reject(StatusCode::NOT_FOUND, "NOT_FOUND"),
  }
}

fn respond(
  status: StatusCode,
  content_type: Option<&'static str>,
  body: OverlayBody,
) -> Response<OverlayBody> {
  let mut response = Response::new(body);
  *response.status_mut() = status;
  let headers = response.headers_mut();
  if let Some(content_type) = content_type {
    headers.insert(CONTENT_TYPE, HeaderValue::from_static(content_type));
  }
  headers.insert(CACHE_CONTROL, HeaderValue::from_static("no-store"));
  headers.insert(X_CONTENT_TYPE_OPTIONS, HeaderValue::from_static("nosniff"));
  response
}

fn full(bytes: impl Into<Bytes>) -> OverlayBody {
  Full::new(bytes.into()).boxed()
}

fn error_response(status: StatusCode, reason: &str) -> Response<OverlayBody> {
  respond(
    status,
    Some(JSON),
    full(format!("{{\"error\":\"{reason}\"}}")),
  )
}

fn data_frame(text: String) -> Result<Frame<Bytes>, Infallible> {
  Ok(Frame::data(Bytes::from(text)))
}

fn snapshot_frame(snapshots: &mut watch::Receiver<Option<String>>) -> String {
  sse_data(snapshots.borrow_and_update().as_deref())
}

struct Feed {
  first: Option<String>,
  snapshots: watch::Receiver<Option<String>>,
  token: watch::Receiver<String>,
  shutdown: watch::Receiver<bool>,
  keepalive: Interval,
  _vote_page: Option<VotePage>,
}

/// `token` must have seen the value the request was checked against, so the
/// feed ends on the next rotation rather than an earlier one.
fn events_response(
  token: watch::Receiver<String>,
  shutdown: watch::Receiver<bool>,
  vote_page: Option<VotePage>,
) -> Response<OverlayBody> {
  let mut snapshots = SNAPSHOT.subscribe();
  let feed = Feed {
    first: Some(snapshot_frame(&mut snapshots)),
    snapshots,
    token,
    shutdown,
    keepalive: interval_at(Instant::now() + KEEPALIVE, KEEPALIVE),
    _vote_page: vote_page,
  };
  let frames = stream::unfold(feed, |mut feed| async move {
    if let Some(first) = feed.first.take() {
      return Some((data_frame(first), feed));
    }
    // A closed channel ends the feed too, or its branch would fire forever.
    let text = tokio::select! {
      changed = feed.snapshots.changed() => match changed {
        Ok(()) => snapshot_frame(&mut feed.snapshots),
        Err(_) => return None,
      },
      _ = feed.keepalive.tick() => KEEPALIVE_FRAME.to_owned(),
      _ = feed.token.changed() => return None,
      _ = feed.shutdown.changed() => return None,
    };
    Some((data_frame(text), feed))
  });
  respond(
    StatusCode::OK,
    Some("text/event-stream"),
    StreamBody::new(frames).boxed(),
  )
}

async fn handle_vote(req: Request<Incoming>, app_handle: AppHandle) -> Response<OverlayBody> {
  let Ok(collected) = Limited::new(req.into_body(), MAX_VOTE_BYTES)
    .collect()
    .await
  else {
    return error_response(StatusCode::PAYLOAD_TOO_LARGE, "TOO_LARGE");
  };
  let Some(vote) = parse_vote(&collected.to_bytes()) else {
    return error_response(StatusCode::BAD_REQUEST, "BAD_BODY");
  };
  if let Err(error) = app_handle.emit(VOTE_EVENT, vote) {
    log::error!("[StreamOverlay] Failed to forward a vote: {error}");
    return error_response(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL");
  }
  respond(StatusCode::NO_CONTENT, None, Empty::<Bytes>::new().boxed())
}

/// The app decides whether a vote can open; the caller only learns it was asked.
/// No content, so a browser opening the link shows no page with its token.
fn handle_start_vote(app_handle: &AppHandle) -> Response<OverlayBody> {
  if let Err(error) = app_handle.emit(START_VOTE_EVENT, ()) {
    log::error!("[StreamOverlay] Failed to ask for a vote: {error}");
    return error_response(StatusCode::INTERNAL_SERVER_ERROR, "INTERNAL");
  }
  respond(StatusCode::NO_CONTENT, None, Empty::<Bytes>::new().boxed())
}

async fn route(req: Request<Incoming>, relay: Relay) -> Response<OverlayBody> {
  let mut token = relay.token.clone();
  let current: String = token.borrow_and_update().clone();
  let decision = {
    let header = |name: &str| req.headers().get(name).and_then(|v| v.to_str().ok());
    let request = RequestParts {
      method: req.method(),
      path: req.uri().path(),
      query: req.uri().query(),
      host: header("host"),
      origin: header("origin"),
      overlay_token: header(TOKEN_HEADER),
      fetch_site: header("sec-fetch-site"),
    };
    classify(&request, &current, relay.port)
  };

  match decision {
    Decision::Reject(status, reason) => {
      // A Stream Deck shows no error, so the log is the only trace of a refused key.
      if req.uri().path() == START_VOTE_PATH {
        log::warn!(
          "[StreamOverlay] Refused a start-vote link: {reason}, sec-fetch-site {:?}",
          req.headers().get("sec-fetch-site")
        );
      }
      error_response(status, reason)
    }
    Decision::Asset { content_type, body } => {
      respond(StatusCode::OK, Some(content_type), full(body))
    }
    Decision::State => {
      let snapshot: Option<String> = SNAPSHOT.borrow().clone();
      respond(
        StatusCode::OK,
        Some(JSON),
        full(snapshot.unwrap_or_else(|| "null".to_string())),
      )
    }
    Decision::Events => events_response(
      token,
      relay.shutdown,
      counts_votes(req.uri().query()).then(VotePage::open),
    ),
    Decision::Vote => handle_vote(req, relay.app_handle).await,
    Decision::StartVote => handle_start_vote(&relay.app_handle),
  }
}

/// The timeout runs only while a request's headers are awaited, so it never ends
/// an open feed.
fn http_server(header_timeout: Duration) -> http1::Builder {
  let mut builder = http1::Builder::new();
  builder
    .timer(TokioTimer::new())
    .header_read_timeout(header_timeout);
  builder
}

/// Dropping the connection on stop also closes idle keep-alive connections,
/// which would otherwise keep answering after the listener is gone.
async fn serve_connection(stream: TcpStream, relay: Relay) {
  let mut shutdown = relay.shutdown.clone();
  let service = service_fn(move |req| {
    let relay = relay.clone();
    async move { Ok::<_, Infallible>(route(req, relay).await) }
  });
  let connection = http_server(HEADER_TIMEOUT).serve_connection(TokioIo::new(stream), service);
  tokio::select! {
    result = connection => {
      if let Err(error) = result {
        log::debug!("[StreamOverlay] Connection ended: {error}");
      }
    }
    _ = shutdown.changed() => {}
  }
}

/// The next connection once fewer than the permitted number are open; until
/// then it waits in the listener's backlog.
async fn next_connection(
  listener: &TcpListener,
  slots: &Arc<Semaphore>,
) -> Option<(TcpStream, OwnedSemaphorePermit)> {
  let slot = Arc::clone(slots).acquire_owned().await.ok()?;
  let (stream, _) = listener.accept().await.ok()?;
  Some((stream, slot))
}

async fn accept_loop(listener: TcpListener, relay: Relay) {
  let mut shutdown = relay.shutdown.clone();
  let slots = Arc::new(Semaphore::new(MAX_CONNECTIONS));
  loop {
    tokio::select! {
      _ = shutdown.changed() => break,
      accepted = next_connection(&listener, &slots) => {
        let Some((stream, slot)) = accepted else { continue };
        let relay = relay.clone();
        tokio::spawn(async move {
          serve_connection(stream, relay).await;
          drop(slot);
        });
      }
    }
  }
}

/// The first free ports, best one first.
async fn bind_free(ports: &[u16]) -> Vec<(TcpListener, u16)> {
  let mut bound = Vec::with_capacity(LISTENED_PORTS);
  for &port in ports {
    if bound.len() == LISTENED_PORTS {
      break;
    }
    let addr = SocketAddr::V4(SocketAddrV4::new(Ipv4Addr::LOCALHOST, port));
    if let Ok(listener) = TcpListener::bind(addr).await {
      bound.push((listener, port));
    }
  }
  bound
}

/// Starting again with a new token ends every feed opened with the old one.
pub async fn start(app_handle: AppHandle, token: String) -> Result<StreamOverlayStatus, Error> {
  if !valid_token(&token) {
    return Err(Error::InvalidInput(
      "Invalid stream overlay token".to_string(),
    ));
  }

  let mut server = SERVER.lock().await;
  if let Some(running) = server.as_ref() {
    running.token.send_if_modified(|current| {
      let rotated = *current != token;
      if rotated {
        *current = token;
      }
      rotated
    });
    return Ok(status_for(running.port));
  }

  let listeners = bind_free(&OVERLAY_PORTS).await;
  let Some(&(_, port)) = listeners.first() else {
    return Err(Error::InvalidInput(
      "No free loopback port for the stream overlay".to_string(),
    ));
  };
  let (token_tx, token_rx) = watch::channel(token);
  let (shutdown_tx, shutdown_rx) = watch::channel(false);
  let relay = Relay {
    port,
    token: token_rx,
    shutdown: shutdown_rx,
    app_handle,
  };
  let mut loops = JoinSet::new();
  for (listener, port) in listeners {
    let relay = Relay {
      port,
      ..relay.clone()
    };
    loops.spawn(accept_loop(listener, relay));
  }
  *server = Some(Running {
    port,
    token: token_tx,
    shutdown: shutdown_tx,
    loops,
  });

  log::info!("[StreamOverlay] Listening on 127.0.0.1:{port}");
  Ok(status_for(port))
}

/// Waits for the listener to close, so an immediate restart gets the same port
/// and the URL saved in OBS keeps working.
pub async fn stop() {
  let mut server = SERVER.lock().await;
  let Some(mut running) = server.take() else {
    return;
  };
  running.shutdown.send_replace(true);
  while let Some(ended) = running.loops.join_next().await {
    if let Err(error) = ended {
      log::warn!("[StreamOverlay] Accept loop ended abnormally: {error}");
    }
  }
  log::info!("[StreamOverlay] Stopped");
}

/// Open overlay pages that count chat's votes.
pub fn listeners() -> usize {
  vote_pages()
}

/// Open overlay pages, whatever they show: each holds one event feed, or shares
/// the feed of another page in the same browser.
pub fn open_pages() -> usize {
  SNAPSHOT.receiver_count()
}

pub async fn status() -> Option<StreamOverlayStatus> {
  SERVER
    .lock()
    .await
    .as_ref()
    .map(|running| status_for(running.port))
}

pub fn publish(state: &str) -> Result<(), Error> {
  SNAPSHOT.send_replace(Some(compact_state(state)?));
  Ok(())
}

#[cfg(test)]
mod tests {
  use super::*;
  use tokio::io::{AsyncReadExt, AsyncWriteExt};
  use tokio::time::timeout;

  const PORT: u16 = 43130;
  const HOST: &str = "127.0.0.1:43130";
  const ORIGIN: &str = "http://127.0.0.1:43130";
  /// 43 characters, the length of 32 random bytes in base64url.
  const TOKEN: &str = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJK-_0123";
  const OTHER_TOKEN: &str = "abcdefghijklmnopqrstuvwxyzABCDEFGHIJK-_0124";

  fn decide(method: Method, path: &str, query: Option<&str>) -> Decision {
    let request = RequestParts {
      method: &method,
      path,
      query,
      host: Some(HOST),
      origin: None,
      overlay_token: None,
      fetch_site: None,
    };
    classify(&request, TOKEN, PORT)
  }

  fn decide_vote(origin: Option<&str>, overlay_token: Option<&str>) -> Decision {
    let request = RequestParts {
      method: &Method::POST,
      path: "/api/vote",
      query: None,
      host: Some(HOST),
      origin,
      overlay_token,
      fetch_site: None,
    };
    classify(&request, TOKEN, PORT)
  }

  #[test]
  fn serves_the_page_without_a_token() {
    assert_eq!(
      decide(Method::GET, "/", None),
      Decision::Asset {
        content_type: "text/html; charset=utf-8",
        body: PAGE_HTML
      }
    );
    assert_eq!(
      decide(Method::GET, "/overlay.js", None),
      Decision::Asset {
        content_type: "text/javascript; charset=utf-8",
        body: PAGE_JS
      }
    );
    assert_eq!(
      decide(Method::GET, "/overlay.css", None),
      Decision::Asset {
        content_type: "text/css; charset=utf-8",
        body: PAGE_CSS
      }
    );
  }

  #[test]
  fn serves_data_only_with_the_current_token() {
    let good = format!("layout=horizontal&t={TOKEN}");
    assert_eq!(
      decide(Method::GET, "/api/state", Some(&good)),
      Decision::State
    );
    assert_eq!(
      decide(Method::GET, "/api/events", Some(&format!("t={TOKEN}"))),
      Decision::Events
    );

    let stale = format!("t={OTHER_TOKEN}");
    for query in [
      None,
      Some("t="),
      Some("layout=vertical"),
      Some(stale.as_str()),
    ] {
      assert_eq!(decide(Method::GET, "/api/state", query), BAD_TOKEN);
      assert_eq!(decide(Method::GET, "/api/events", query), BAD_TOKEN);
    }
  }

  #[test]
  fn refuses_a_foreign_host_before_anything_else() {
    let query = format!("t={TOKEN}");
    for host in [
      None,
      Some("localhost:43130"),
      Some("attacker.example.com:43130"),
    ] {
      for (method, path) in [
        (Method::GET, "/"),
        (Method::GET, "/api/state"),
        (Method::POST, "/api/vote"),
        (Method::GET, "/missing"),
      ] {
        let request = RequestParts {
          method: &method,
          path,
          query: Some(&query),
          host,
          origin: Some(ORIGIN),
          overlay_token: Some(TOKEN),
          fetch_site: None,
        };
        assert_eq!(
          classify(&request, TOKEN, PORT),
          Decision::Reject(StatusCode::FORBIDDEN, "BAD_HOST")
        );
      }
    }
  }

  fn decide_start_vote(query: Option<&str>, fetch_site: Option<&str>) -> Decision {
    let request = RequestParts {
      method: &Method::GET,
      path: "/api/start-vote",
      query,
      host: Some(HOST),
      origin: None,
      overlay_token: None,
      fetch_site,
    };
    classify(&request, TOKEN, PORT)
  }

  #[test]
  fn starts_a_vote_with_the_token_but_never_for_a_web_page() {
    let good = format!("t={TOKEN}");
    let stale = format!("t={OTHER_TOKEN}");
    // No header from a Stream Deck, "none" from a link typed in a browser.
    for site in [None, Some("none")] {
      assert_eq!(decide_start_vote(Some(&good), site), Decision::StartVote);
      assert_eq!(decide_start_vote(Some(&stale), site), BAD_TOKEN);
      assert_eq!(decide_start_vote(None, site), BAD_TOKEN);
    }
    // Sent by Chrome for an image, a frame, a fetch or a link on a page.
    for site in ["cross-site", "same-site", "same-origin"] {
      assert_eq!(
        decide_start_vote(Some(&good), Some(site)),
        Decision::Reject(StatusCode::FORBIDDEN, "BAD_ORIGIN")
      );
    }
    assert_eq!(
      decide(Method::POST, "/api/start-vote", Some(&good)),
      Decision::Reject(StatusCode::NOT_FOUND, "NOT_FOUND")
    );
  }

  #[test]
  fn accepts_a_vote_only_from_the_page_with_the_token() {
    assert_eq!(decide_vote(Some(ORIGIN), Some(TOKEN)), Decision::Vote);

    let bad_origin = Decision::Reject(StatusCode::FORBIDDEN, "BAD_ORIGIN");
    for origin in [
      None,
      Some("null"),
      Some("http://127.0.0.1:43131"),
      Some("http://localhost:43130"),
      Some("https://127.0.0.1:43130"),
    ] {
      assert_eq!(decide_vote(origin, Some(TOKEN)), bad_origin);
    }
    // Origin is checked before the token.
    assert_eq!(decide_vote(Some("https://evil.example"), None), bad_origin);

    assert_eq!(decide_vote(Some(ORIGIN), None), BAD_TOKEN);
    assert_eq!(decide_vote(Some(ORIGIN), Some(OTHER_TOKEN)), BAD_TOKEN);
  }

  #[test]
  fn answers_404_for_unknown_paths_and_wrong_methods() {
    let not_found = Decision::Reject(StatusCode::NOT_FOUND, "NOT_FOUND");
    let query = format!("t={TOKEN}");
    for (method, path) in [
      (Method::GET, "/api/vote"),
      (Method::POST, "/api/state"),
      (Method::POST, "/"),
      (Method::PUT, "/api/vote"),
      (Method::OPTIONS, "/api/vote"),
      (Method::HEAD, "/"),
      (Method::GET, "/overlay.html"),
      (Method::GET, "/api/state/"),
      (Method::GET, "/../Cargo.toml"),
    ] {
      assert_eq!(decide(method, path, Some(&query)), not_found);
    }
  }

  #[test]
  fn requires_a_loopback_literal_host() {
    for host in ["127.0.0.1", "127.0.0.1:43130", "[::1]", "[::1]:43130"] {
      assert!(host_is_loopback(Some(host)), "{host} should be accepted");
    }
    for host in [
      "localhost",
      "localhost:43130",
      "127.0.0.1.attacker.example.com",
      "attacker.example.com:43130",
      "127.0.0.1:",
      "127.0.0.2:43130",
      "",
    ] {
      assert!(!host_is_loopback(Some(host)), "{host} should be refused");
    }
    assert!(!host_is_loopback(None));
  }

  #[test]
  fn validates_the_token_shape() {
    assert!(valid_token(TOKEN));
    assert!(valid_token(&"a".repeat(128)));
    assert!(!valid_token(&"a".repeat(42)));
    assert!(!valid_token(&"a".repeat(129)));
    assert!(!valid_token(""));
    for bad in ['.', '+', '/', '=', ' ', '&', 'é'] {
      let token = format!("{}{bad}", &TOKEN[..42]);
      assert!(!valid_token(&token), "{token:?} should be refused");
    }
  }

  #[test]
  fn compares_tokens_exactly() {
    assert!(token_matches(TOKEN, Some(TOKEN)));
    assert!(!token_matches(TOKEN, Some(OTHER_TOKEN)));
    assert!(!token_matches(TOKEN, Some(&TOKEN[..42])));
    assert!(!token_matches(TOKEN, Some("")));
    assert!(!token_matches(TOKEN, None));
    assert!(!token_matches("", Some("")));
  }

  #[test]
  fn reads_the_token_from_any_query_position() {
    assert_eq!(query_token(Some("t=abc")), Some("abc"));
    assert_eq!(query_token(Some("layout=h&t=abc&demo=1")), Some("abc"));
    assert_eq!(query_token(Some("tt=abc")), None);
    assert_eq!(query_token(Some("")), None);
    assert_eq!(query_token(None), None);
  }

  #[test]
  fn counts_only_open_pages_that_count_votes() {
    assert!(counts_votes(Some("t=abc&votes=1")));
    assert!(!counts_votes(Some("t=abc")));
    assert!(!counts_votes(None));
    let before = vote_pages();
    let page = VotePage::open();
    assert_eq!(vote_pages(), before + 1);
    drop(page);
    assert_eq!(vote_pages(), before);
  }

  #[test]
  fn reads_a_running_count_apart_from_the_result() {
    let running = parse_vote(br#"{"voteId":"v1","option":0,"tallies":[1,0],"partial":true}"#);
    assert!(running.is_some_and(|vote| vote.partial));
  }

  #[test]
  fn accepts_a_well_formed_vote() {
    let vote = parse_vote(br#"{"voteId":"v1","option":2,"tallies":[3,0,7]}"#);
    assert_eq!(
      vote,
      Some(StreamOverlayVote {
        vote_id: "v1".to_string(),
        option: 2,
        tallies: vec![3, 0, 7],
        partial: false,
      })
    );
    let longest = format!(
      r#"{{"voteId":"{}","option":3,"tallies":[0,0,0,1]}}"#,
      "x".repeat(64)
    );
    assert!(parse_vote(longest.as_bytes()).is_some());
  }

  #[test]
  fn refuses_a_malformed_vote() {
    let too_long_id = format!(
      r#"{{"voteId":"{}","option":0,"tallies":[1]}}"#,
      "x".repeat(65)
    );
    for body in [
      r#"{"voteId":"v1","option":2,"tallies":[1,2]}"#,
      r#"{"voteId":"v1","option":4,"tallies":[1,2,3,4]}"#,
      r#"{"voteId":"v1","option":0,"tallies":[]}"#,
      r#"{"voteId":"v1","option":0,"tallies":[1,2,3,4,5]}"#,
      r#"{"voteId":"","option":0,"tallies":[1]}"#,
      r#"{"voteId":"v1","option":-1,"tallies":[1]}"#,
      r#"{"voteId":"v1","option":"0","tallies":[1]}"#,
      r#"{"voteId":"v1","option":0,"tallies":[-1]}"#,
      r#"{"voteId":"v1","option":0,"tallies":[1.5]}"#,
      r#"{"voteId":"v1","tallies":[1]}"#,
      r#"{"modId":"m1","option":0,"tallies":[1]}"#,
      "not json",
      "",
      too_long_id.as_str(),
    ] {
      assert_eq!(
        parse_vote(body.as_bytes()),
        None,
        "{body} should be refused"
      );
    }
  }

  #[test]
  fn frames_a_snapshot_on_one_data_line() {
    assert_eq!(sse_data(None), "data: null\n\n");

    // Keys already sorted, so the result holds with or without preserve_order.
    let pretty = "{\n  \"note\": \"two\\nlines\",\n  \"phase\": \"match\"\n}";
    let compact = compact_state(pretty).expect("valid JSON");
    let frame = sse_data(Some(&compact));
    assert_eq!(
      frame,
      "data: {\"note\":\"two\\nlines\",\"phase\":\"match\"}\n\n"
    );
    assert_eq!(frame.matches('\n').count(), 2);
  }

  #[test]
  fn refuses_state_that_is_too_large_or_not_json() {
    assert!(compact_state("not json").is_err());
    assert!(compact_state("").is_err());
    let oversized = format!("\"{}\"", "a".repeat(MAX_STATE_BYTES));
    assert!(compact_state(&oversized).is_err());
    assert_eq!(compact_state("null").ok().as_deref(), Some("null"));
  }

  const SHORT: Duration = Duration::from_millis(50);
  const LONG: Duration = Duration::from_secs(5);

  #[tokio::test]
  async fn drops_a_connection_that_never_finishes_its_headers_or_sits_idle() {
    for sent in [
      "GET / HTTP/1.1\r\n",
      "GET / HTTP/1.1\r\nhost: 127.0.0.1\r\n\r\n",
    ] {
      let (mut client, server) = tokio::io::duplex(1024);
      let service = service_fn(|_: Request<Incoming>| async {
        Ok::<_, Infallible>(error_response(StatusCode::NOT_FOUND, "NOT_FOUND"))
      });
      tokio::spawn(http_server(SHORT).serve_connection(TokioIo::new(server), service));
      client.write_all(sent.as_bytes()).await.unwrap();

      let closed = timeout(LONG, client.read_to_end(&mut Vec::new())).await;
      assert!(closed.is_ok(), "still open after {sent:?}");
    }
  }

  #[tokio::test]
  async fn the_header_timeout_leaves_an_open_feed_alone() {
    let (_token, token) = watch::channel(TOKEN.to_string());
    let (_stop, shutdown) = watch::channel(false);
    let (mut client, server) = tokio::io::duplex(64 * 1024);
    let service = service_fn(move |_: Request<Incoming>| {
      let response = events_response(token.clone(), shutdown.clone(), None);
      async { Ok::<_, Infallible>(response) }
    });
    tokio::spawn(http_server(SHORT).serve_connection(TokioIo::new(server), service));
    client
      .write_all(b"GET /api/events HTTP/1.1\r\nhost: 127.0.0.1\r\n\r\n")
      .await
      .unwrap();

    let mut received = Vec::new();
    let ended = timeout(SHORT * 10, client.read_to_end(&mut received)).await;
    assert!(ended.is_err(), "the feed was closed");
    assert!(String::from_utf8_lossy(&received).contains("data: "));
  }

  #[tokio::test]
  async fn a_connection_past_the_cap_waits_for_a_free_slot() {
    let listener = TcpListener::bind((Ipv4Addr::LOCALHOST, 0)).await.unwrap();
    let address = listener.local_addr().unwrap();
    let slots = Arc::new(Semaphore::new(1));
    let _first = TcpStream::connect(address).await.unwrap();
    let _second = TcpStream::connect(address).await.unwrap();

    let open = timeout(LONG, next_connection(&listener, &slots))
      .await
      .unwrap();
    assert!(open.is_some());
    let waiting = timeout(SHORT, next_connection(&listener, &slots)).await;
    assert!(waiting.is_err(), "a connection went past the cap");

    drop(open);
    let next = timeout(LONG, next_connection(&listener, &slots)).await;
    assert!(next.is_ok_and(|next| next.is_some()));
  }

  #[tokio::test]
  async fn a_link_made_on_a_fallback_port_works_once_the_first_is_free_again() {
    let any = (Ipv4Addr::LOCALHOST, 0);
    let first = TcpListener::bind(any).await.unwrap();
    let second = TcpListener::bind(any).await.unwrap();
    let ports = [&first, &second].map(|taken| taken.local_addr().unwrap().port());
    drop(second);
    let ports_of = |bound: Vec<(TcpListener, u16)>| -> Vec<u16> {
      bound.into_iter().map(|(_, port)| port).collect()
    };

    assert_eq!(ports_of(bind_free(&ports).await), [ports[1]]);
    drop(first);
    assert_eq!(ports_of(bind_free(&ports).await), ports);
  }

  #[test]
  fn prefers_only_the_first_port() {
    assert!(status_for(OVERLAY_PORTS[0]).preferred_port);
    assert!(!status_for(OVERLAY_PORTS[1]).preferred_port);
  }
}
