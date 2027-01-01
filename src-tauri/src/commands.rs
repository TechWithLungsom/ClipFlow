
use tauri::{AppHandle, Emitter, State};

use crate::database::Database;
use crate::models::ClipboardEntry;

// Retrieve all clipboard history
#[tauri::command]
pub fn get_history(
    database: State<'_, Database>,
) -> Result<Vec<ClipboardEntry>, String> {
    database.get_history()
}

// Delete a clipboard item
#[tauri::command]
pub fn delete_item(
    id: String,
    database: State<'_, Database>,
    app: AppHandle,
) -> Result<(), String> {
    database.delete_item(&id)?;

    let _ = app.emit("history-updated", ());

    Ok(())
}

// Pin or unpin an item
#[tauri::command]
pub fn toggle_pin(
    id: String,
    database: State<'_, Database>,
    app: AppHandle,
) -> Result<(), String> {
    database.toggle_pin(&id)?;

    let _ = app.emit("history-updated", ());

    Ok(())
}

// Clear all clipboard history
#[tauri::command]
pub fn clear_history(
    database: State<'_, Database>,
    app: AppHandle,
) -> Result<(), String> {
    database.clear_history()?;

    let _ = app.emit("history-updated", ());

    Ok(())
}
