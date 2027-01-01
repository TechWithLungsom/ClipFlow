
use std::sync::atomic::{AtomicBool, Ordering};
use std::thread;
use std::time::Duration;

use tauri::{AppHandle, Emitter, Manager, State};
use tauri_plugin_clipboard_manager::ClipboardExt;

use crate::database::Database;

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
    state.enabled.store(enabled, Ordering::SeqCst);
}

#[tauri::command]
pub fn get_monitoring(
    state: State<'_, ClipboardMonitor>,
) -> bool {
    state.enabled.load(Ordering::SeqCst)
}

pub fn start_monitoring(app: AppHandle) {
    thread::spawn(move || {
        let mut last_text = String::new();
        let mut was_enabled = false;

        loop {
            let enabled = app
                .state::<ClipboardMonitor>()
                .enabled
                .load(Ordering::SeqCst);

            if enabled {
                if let Ok(text) = app.clipboard().read_text() {
                    if !was_enabled {
                        // Ignore content copied before
                        // monitoring was enabled.
                        last_text = text;
                        was_enabled = true;
                    } else if text != last_text {
                        last_text = text.clone();

                        if !text.trim().is_empty()
                            && text.len() <= 65_536
                            && app
                                .state::<ClipboardMonitor>()
                                .enabled
                                .load(Ordering::SeqCst)
                        {
                            let database =
                                app.state::<Database>();

                            match database.insert_item(&text) {
                                Ok(()) => {
                                    let _ = app.emit(
                                        "history-updated",
                                        (),
                                    );
                                }

                                Err(_) => {
                                    let _ = app.emit(
                                        "history-error",
                                        "Unable to save clipboard item.",
                                    );
                                }
                            }
                        }
                    }
                }
            } else {
                last_text.clear();
                was_enabled = false;
            }

            thread::sleep(
                Duration::from_millis(750)
            );
        }
    });
}
