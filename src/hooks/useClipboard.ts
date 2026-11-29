
import { useEffect, useState } from "react";
import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

import type { ClipboardEntry } from "../types/clipboard";

const MAX_HISTORY = 100;

export function useClipboard() {
  const [history, setHistory] = useState<ClipboardEntry[]>([]);
  const [monitoring, setMonitoring] = useState(false);
  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    let disposed = false;
    let cleanup: (() => void) | undefined;

    listen<string>("clipboard-changed", (event) => {
      if (disposed) return;

      const content = event.payload;

      setHistory((previous) => {
        const existing = previous.find(
          (item) => item.content === content
        );

        const newItem: ClipboardEntry = {
          id: existing?.id ?? crypto.randomUUID(),
          content,
          type: /^https?:\/\/\S+$/i.test(content.trim())
            ? "link"
            : "text",
          createdAt: Date.now(),
          pinned: existing?.pinned ?? false,
        };

        const remaining = previous.filter(
          (item) => item.content !== content
        );

        const updated = [newItem, ...remaining];

        const pinned = updated.filter(
          (item) => item.pinned
        );

        const unpinned = updated.filter(
          (item) => !item.pinned
        );

        return [
          ...pinned,
          ...unpinned.slice(
            0,
            Math.max(0, MAX_HISTORY - pinned.length)
          ),
        ];
      });
    })
      .then((unlisten) => {
        if (disposed) {
          unlisten();
        } else {
          cleanup = unlisten;
          setReady(true);
        }
      })
      .catch((err) => {
        if (!disposed) setError(String(err));
      });

    return () => {
      disposed = true;
      cleanup?.();
    };
  }, []);

  async function toggleMonitoring() {
    try {
      const next = !monitoring;

      await invoke("set_monitoring", {
        enabled: next,
      });

      setMonitoring(next);
      setError("");
    } catch (err) {
      setError(String(err));
    }
  }

  async function copyItem(content: string) {
    try {
      await writeText(content);
      setError("");
      return true;
    } catch (err) {
      setError(String(err));
      return false;
    }
  }

  function deleteItem(id: string) {
    setHistory((previous) =>
      previous.filter((item) => item.id !== id)
    );
  }

  function togglePin(id: string) {
    setHistory((previous) =>
      previous.map((item) =>
        item.id === id
          ? { ...item, pinned: !item.pinned }
          : item
      )
    );
  }

  function clearHistory() {
    setHistory([]);
  }

  return {
    history,
    monitoring,
    ready,
    error,
    toggleMonitoring,
    copyItem,
    deleteItem,
    togglePin,
    clearHistory,
  };
}
