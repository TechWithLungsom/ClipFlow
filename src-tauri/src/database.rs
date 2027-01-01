
use rusqlite::{params, Connection, Result};
use std::path::Path;
use std::sync::Mutex;
use std::time::{SystemTime, UNIX_EPOCH};
use uuid::Uuid;

use crate::models::ClipboardEntry;

const MAX_HISTORY: i64 = 100;

pub struct Database {
    pub connection: Mutex<Connection>,
}

impl Database {
    // Initialize the database
    pub fn new(path: &Path) -> Result<Self> {
        let connection = Connection::open(path)?;

        connection.execute_batch(
            "
            PRAGMA secure_delete = ON;

            CREATE TABLE IF NOT EXISTS clipboard_history (
                id TEXT PRIMARY KEY,
                content TEXT NOT NULL UNIQUE,
                type TEXT NOT NULL DEFAULT 'text',
                created_at INTEGER NOT NULL,
                pinned INTEGER NOT NULL DEFAULT 0
            );

            CREATE INDEX IF NOT EXISTS idx_history_order
            ON clipboard_history(pinned DESC, created_at DESC);
            ",
        )?;

        Ok(Self {
            connection: Mutex::new(connection),
        })
    }

    // Save a new clipboard item
    pub fn insert_item(
        &self,
        content: &str,
    ) -> Result<(), String> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|e| e.to_string())?;

        let id = Uuid::new_v4().to_string();

        let trimmed = content.trim();

        let item_type = if
            (trimmed.starts_with("https://")
                || trimmed.starts_with("http://"))
            && !trimmed.chars().any(char::is_whitespace)
        {
            "link"
        } else {
            "text"
        };

        let created_at = SystemTime::now()
            .duration_since(UNIX_EPOCH)
            .map_err(|e| e.to_string())?
            .as_millis() as i64;

        let transaction = connection
            .transaction()
            .map_err(|e| e.to_string())?;

        transaction
            .execute(
                "
                INSERT INTO clipboard_history
                    (id, content, type, created_at, pinned)
                VALUES (?1, ?2, ?3, ?4, 0)

                ON CONFLICT(content)
                DO UPDATE SET
                    created_at = excluded.created_at,
                    type = excluded.type
                ",
                params![
                    id,
                    content,
                    item_type,
                    created_at
                ],
            )
            .map_err(|e| e.to_string())?;

        Self::enforce_limit(&transaction)?;

        transaction
            .commit()
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    // Retrieve clipboard history
    pub fn get_history(
        &self,
    ) -> Result<Vec<ClipboardEntry>, String> {
        let connection = self
            .connection
            .lock()
            .map_err(|e| e.to_string())?;

        let mut statement = connection
            .prepare(
                "
                SELECT id, content, type,
                       created_at, pinned
                FROM clipboard_history
                ORDER BY pinned DESC,
                         created_at DESC
                ",
            )
            .map_err(|e| e.to_string())?;

        let rows = statement
            .query_map([], |row| {
                Ok(ClipboardEntry {
                    id: row.get(0)?,
                    content: row.get(1)?,
                    item_type: row.get(2)?,
                    created_at: row.get(3)?,
                    pinned: row.get::<_, i64>(4)? != 0,
                })
            })
            .map_err(|e| e.to_string())?;

        rows.collect::<Result<Vec<_>>>()
            .map_err(|e| e.to_string())
    }

    // Delete an individual item
    pub fn delete_item(
        &self,
        id: &str,
    ) -> Result<(), String> {
        let connection = self
            .connection
            .lock()
            .map_err(|e| e.to_string())?;

        connection
            .execute(
                "
                DELETE FROM clipboard_history
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    // Pin or unpin an item
    pub fn toggle_pin(
        &self,
        id: &str,
    ) -> Result<(), String> {
        let mut connection = self
            .connection
            .lock()
            .map_err(|e| e.to_string())?;

        let transaction = connection
            .transaction()
            .map_err(|e| e.to_string())?;

        transaction
            .execute(
                "
                UPDATE clipboard_history
                SET pinned = CASE
                    WHEN pinned = 1 THEN 0
                    ELSE 1
                END
                WHERE id = ?1
                ",
                params![id],
            )
            .map_err(|e| e.to_string())?;

        Self::enforce_limit(&transaction)?;

        transaction
            .commit()
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    // Delete all clipboard history
    pub fn clear_history(&self) -> Result<(), String> {
        let connection = self
            .connection
            .lock()
            .map_err(|e| e.to_string())?;

        connection
            .execute(
                "DELETE FROM clipboard_history",
                [],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }

    // Keep recent items while preserving pinned items
    fn enforce_limit(
        connection: &Connection,
    ) -> Result<(), String> {
        let pinned_count: i64 = connection
            .query_row(
                "
                SELECT COUNT(*)
                FROM clipboard_history
                WHERE pinned = 1
                ",
                [],
                |row| row.get(0),
            )
            .map_err(|e| e.to_string())?;

        let unpinned_limit =
            (MAX_HISTORY - pinned_count).max(0);

        connection
            .execute(
                "
                DELETE FROM clipboard_history
                WHERE id IN (
                    SELECT id
                    FROM clipboard_history
                    WHERE pinned = 0
                    ORDER BY created_at DESC
                    LIMIT -1 OFFSET ?1
                )
                ",
                params![unpinned_limit],
            )
            .map_err(|e| e.to_string())?;

        Ok(())
    }
}
