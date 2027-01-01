
mod clipboard;
mod commands;
mod database;
mod models;

use std::fs;
use tauri::Manager;

use clipboard::ClipboardMonitor;
use database::Database;

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    tauri::Builder::default()
        .plugin(
            tauri_plugin_clipboard_manager::init()
        )
        .plugin(tauri_plugin_opener::init())
        .manage(ClipboardMonitor::default())
        .setup(|app| {
            // Locate the application data directory
            let app_data_dir =
                app.path().app_data_dir()?;

            // Create the directory if necessary
            fs::create_dir_all(&app_data_dir)?;

            // Create the SQLite database path
            let database_path =
                app_data_dir.join("clipboard.db");

            // Initialize the database
            let database =
                Database::new(&database_path)?;

            // Restrict database file permissions on macOS
            #[cfg(unix)]
            {
                use std::os::unix::fs::PermissionsExt;

                fs::set_permissions(
                    &database_path,
                    fs::Permissions::from_mode(0o600),
                )?;
            }

            // Register the database as shared state
            app.manage(database);

            // Start the clipboard monitoring thread
            clipboard::start_monitoring(
                app.handle().clone()
            );

            Ok(())
        })
        .invoke_handler(
            tauri::generate_handler![
                clipboard::set_monitoring,
                clipboard::get_monitoring,
                commands::get_history,
                commands::delete_item,
                commands::toggle_pin,
                commands::clear_history
            ]
        )
        .run(tauri::generate_context!())
        .expect("error while running ClipFlow");
}
