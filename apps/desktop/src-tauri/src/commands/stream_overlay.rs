use crate::app_runtime::AppHandle;
use crate::errors::Error;
use crate::stream_overlay::{self, StreamOverlayStatus};

#[tauri::command]
pub async fn start_stream_overlay(
  app_handle: AppHandle,
  token: String,
) -> Result<StreamOverlayStatus, Error> {
  stream_overlay::start(app_handle, token).await
}

#[tauri::command]
pub async fn stop_stream_overlay() -> Result<(), Error> {
  stream_overlay::stop().await;
  Ok(())
}

#[tauri::command]
pub fn get_stream_overlay_listeners() -> usize {
  stream_overlay::listeners()
}

#[tauri::command]
pub fn get_stream_overlay_pages() -> usize {
  stream_overlay::open_pages()
}

#[tauri::command]
pub async fn get_stream_overlay_status() -> Result<Option<StreamOverlayStatus>, Error> {
  Ok(stream_overlay::status().await)
}

#[tauri::command]
pub async fn publish_stream_overlay_state(state: String) -> Result<(), Error> {
  stream_overlay::publish(&state)
}
