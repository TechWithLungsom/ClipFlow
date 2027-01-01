
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
#[serde(rename_all = "camelCase")]
pub struct ClipboardEntry {
    pub id: String,
    pub content: String,

    #[serde(rename = "type")]
    pub item_type: String,

    pub created_at: i64,
    pub pinned: bool,
}
