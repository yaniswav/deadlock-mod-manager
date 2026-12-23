//! Chromium asks before a page reaches a server on this computer, and the
//! request hangs until someone answers. Only the app's own page is allowed,
//! and only loopback: the stream overlay preview, OBS and the chat apps it
//! connects to all listen there.

use tauri::webview::PageLoadEvent;
use tauri_runtime_cef::cef::{
  CefString, ContentSettingTypes, ContentSettingValues, ImplBrowser, ImplBrowserHost,
  ImplRequestContext,
};

use super::AppRuntime;

/// Where Tauri serves the bundled frontend.
const APP_HOST: &str = "tauri.localhost";

pub fn plugin() -> tauri::plugin::TauriPlugin<AppRuntime> {
  tauri::plugin::Builder::<AppRuntime>::new("loopback-access")
    .on_page_load(|webview, page| {
      if webview.label() != "main"
        || page.url().host_str() != Some(APP_HOST)
        || !matches!(page.event(), PageLoadEvent::Started)
      {
        return;
      }
      let origin = page.url().origin().ascii_serialization();
      let allowed = webview.with_webview(move |webview| {
        let Some(context) = webview
          .browser()
          .host()
          .and_then(|host| host.request_context())
        else {
          log::warn!("[CEF] No request context to allow loopback access on");
          return;
        };
        let origin = CefString::from(origin.as_str());
        context.set_content_setting(
          Some(&origin),
          Some(&origin),
          ContentSettingTypes::LOOPBACK_NETWORK,
          ContentSettingValues::ALLOW,
        );
      });
      if let Err(error) = allowed {
        log::warn!("[CEF] Could not allow loopback access: {error}");
      }
    })
    .build()
}
