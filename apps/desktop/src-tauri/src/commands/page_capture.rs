//! Pictures a region of the main webview as WebView2 itself draws it, through
//! the DevTools protocol, so exports keep everything the compositor does.

use base64::Engine;
use tauri::WebviewWindow;
use tauri::ipc::Response;

use crate::app_runtime::AppRuntime;
use crate::errors::Error;

/// Runs one DevTools protocol method on the main webview and returns its JSON result.
async fn call_devtools(
  window: &WebviewWindow<AppRuntime>,
  method: &'static str,
  params: serde_json::Value,
) -> Result<String, Error> {
  use webview2_com::CallDevToolsProtocolMethodCompletedHandler;
  use windows_core::{HSTRING, PCWSTR};

  let params = params.to_string();
  let (sender, receiver) = tokio::sync::oneshot::channel::<Result<String, String>>();
  window.with_webview(move |platform| {
    let call = || -> windows_core::Result<()> {
      let webview = unsafe { platform.controller().CoreWebView2()? };
      let mut sender = Some(sender);
      let handler = CallDevToolsProtocolMethodCompletedHandler::create(Box::new(
        move |result, json| {
          if let Some(sender) = sender.take() {
            let _ = sender.send(result.map(|()| json).map_err(|error| error.to_string()));
          }
          Ok(())
        },
      ));
      let method = HSTRING::from(method);
      let params = HSTRING::from(params.as_str());
      unsafe {
        webview.CallDevToolsProtocolMethod(
          PCWSTR(method.as_ptr()),
          PCWSTR(params.as_ptr()),
          &handler,
        )
      }
    };
    if let Err(error) = call() {
      log::error!("[PageCapture] Could not call {method} on the webview: {error}");
    }
  })?;
  receiver
    .await
    .map_err(|_| Error::PageCapture("the webview dropped the call".into()))?
    .map_err(Error::PageCapture)
}

/// Lays the page out at `width` by `height` CSS pixels drawn `scale` times over, once
/// for a whole film: changing the scale per capture makes the webview visibly resize.
#[tauri::command]
pub async fn begin_page_film(
  window: WebviewWindow<AppRuntime>,
  width: u32,
  height: u32,
  scale: f64,
) -> Result<(), Error> {
  let params = serde_json::json!({
    "width": width,
    "height": height,
    "deviceScaleFactor": scale.clamp(1.0, 4.0),
    "mobile": false,
  });
  call_devtools(&window, "Emulation.setDeviceMetricsOverride", params).await?;
  Ok(())
}

/// Puts the page back at the window's own size and scale.
#[tauri::command]
pub async fn end_page_film(window: WebviewWindow<AppRuntime>) -> Result<(), Error> {
  call_devtools(
    &window,
    "Emulation.clearDeviceMetricsOverride",
    serde_json::json!({}),
  )
  .await?;
  Ok(())
}

/// A JPEG of the page region `x`, `y`, `width` by `height` (CSS pixels), at the page's current scale.
#[tauri::command]
pub async fn capture_page_region(
  window: WebviewWindow<AppRuntime>,
  x: f64,
  y: f64,
  width: f64,
  height: f64,
  quality: u8,
) -> Result<Response, Error> {
  let params = serde_json::json!({
    "format": "jpeg",
    "quality": quality.min(100),
    "fromSurface": true,
    "captureBeyondViewport": false,
    "clip": { "x": x, "y": y, "width": width, "height": height, "scale": 1 },
  });
  let json = call_devtools(&window, "Page.captureScreenshot", params).await?;
  let data = serde_json::from_str::<serde_json::Value>(&json)
    .ok()
    .and_then(|value| value.get("data")?.as_str().map(str::to_owned))
    .ok_or_else(|| Error::PageCapture("the capture came back without an image".into()))?;
  let bytes = base64::engine::general_purpose::STANDARD
    .decode(data)
    .map_err(|error| Error::PageCapture(error.to_string()))?;
  Ok(Response::new(bytes))
}
