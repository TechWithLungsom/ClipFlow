
import { useState } from "react";
import {
  Clipboard,
  Search,
  ShieldCheck,
  Trash2,
  Pause,
  Play,
} from "lucide-react";

import ClipboardItem from "./components/ClipboardItem";
import { useClipboard } from "./hooks/useClipboard";
import type { ClipboardFilter } from "./types/clipboard";

import "./App.css";

const filters: {
  label: string;
  value: ClipboardFilter;
}[] = [
  { label: "All", value: "all" },
  { label: "Text", value: "text" },
  { label: "Links", value: "link" },
  { label: "Pinned", value: "pinned" },
];

function App() {
  const {
    history,
    monitoring,
    ready,
    error,
    toggleMonitoring,
    copyItem,
    deleteItem,
    togglePin,
    clearHistory,
  } = useClipboard();

  const [search, setSearch] = useState("");
  const [filter, setFilter] =
    useState<ClipboardFilter>("all");

  const filteredHistory = history
    .filter((item) => {
      const matchesSearch = item.content
        .toLowerCase()
        .includes(search.toLowerCase());

      const matchesFilter =
        filter === "all" ||
        (filter === "pinned" && item.pinned) ||
        item.type === filter;

      return matchesSearch && matchesFilter;
    })
    .sort(
      (a, b) =>
        Number(b.pinned) - Number(a.pinned) ||
        b.createdAt - a.createdAt
    );

  async function handleClearHistory() {
    const success = await clearHistory();

    if (success) {
      setSearch("");
      setFilter("all");
    }
  }

  return (
    <main className="app">
      <header className="header">
        <div>
          <div className="brand">
            <Clipboard size={25} />
            <h1>ClipFlow.</h1>
          </div>

          <p className="subtitle">
            Everything you copy, in one place.
          </p>
        </div>

        <button
          className={`monitor-button ${
            monitoring ? "active" : ""
          }`}
          disabled={!ready}
          onClick={toggleMonitoring}
        >
          {monitoring ? (
            <Pause size={14} />
          ) : (
            <Play size={14} />
          )}

          {monitoring ? "Pause" : "Start"}
        </button>
      </header>

      <div className="monitor-status">
        <span
          className={`status-dot ${
            monitoring ? "online" : ""
          }`}
        />

        {monitoring
          ? "Clipboard monitoring active"
          : "Clipboard monitoring paused"}
      </div>

      {error && <p className="error">{error}</p>}

      <div className="search-box">
        <Search size={18} />

        <input
          value={search}
          onChange={(event) =>
            setSearch(event.target.value)
          }
          placeholder="Search clipboard history..."
        />
      </div>

      <div className="toolbar">
        <div className="filters">
          {filters.map((item) => (
            <button
              key={item.value}
              className={`filter-button ${
                filter === item.value
                  ? "selected"
                  : ""
              }`}
              onClick={() => setFilter(item.value)}
            >
              {item.label}
            </button>
          ))}
        </div>

        {/* Clear all clipboard history */}
        <button
          className="icon-button danger"
          title="Clear all history"
          aria-label="Clear all history"
          disabled={history.length === 0}
          onClick={handleClearHistory}
        >
          <Trash2 size={18} />
        </button>
      </div>

      <div className="section-label">
        <span>CLIPBOARD HISTORY</span>
        <span>{filteredHistory.length} items</span>
      </div>

      <section className="clipboard-list">
        {filteredHistory.length === 0 ? (
          <div className="empty-state">
            <Clipboard size={45} />

            <h3>
              {history.length === 0
                ? "No clipboard items"
                : "No matching items"}
            </h3>

            <p>
              {history.length > 0
                ? "Try a different search or filter."
                : monitoring
                  ? "Copy some text using Command + C."
                  : "Start monitoring to capture copied text."}
            </p>
          </div>
        ) : (
          filteredHistory.map((item) => (
            <ClipboardItem
              key={item.id}
              item={item}
              onCopy={copyItem}
              onDelete={deleteItem}
              onPin={togglePin}
            />
          ))
        )}
      </section>

      <footer className="footer">
        <span>
          <ShieldCheck size={15} />
          Stored locally
        </span>

        <span>v0.3.0</span>
      </footer>
    </main>
  );
}

export default App;
