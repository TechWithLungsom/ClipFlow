
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_clipboard_manager::ClipboardExt;

pub struct ClipboardMonitor {
    pub enabled: AtomicBool,
}

impl Default for ClipboardMonitor {
    fn default() -> Self {
        Self {
            enabled: AtomicBool::new(false),
        }
    }
}

#[tauri::command]
pub fn set_monitoring(
    enabled: bool,
    state: State<'_, ClipboardMonitor>,
) {
    state.enabled.store(enabled, Ordering::Relaxed);
}

pub fn start_monitoring(app: AppHandle) {
    thread::spawn(move || {
        let mut last_text = String::new();
        let mut was_enabled = false;

        loop {
            let enabled = app
                .state::<ClipboardMonitor>()
                .enabled
                .load(Ordering::Relaxed);

            if enabled {
                if let Ok(text) = app.clipboard().read_text() {
                    if !was_enabled {
                        // Establish a baseline without saving
                        // clipboard contents from before consent.
                        last_text = text;
                        was_enabled = true;
                    } else if text != last_text {
                        last_text = text.clone();

                        if !text.trim().is_empty()
                            && text.len() <= 65_536
                        {
                            let _ = app.emit(
                                "clipboard-changed",
                                text,
                            );
                        }
                    }
                }
            } else {
                last_text.clear();
                was_enabled = false;
            }

            thread::sleep(Duration::from_millis(750));
        }
    });
}
