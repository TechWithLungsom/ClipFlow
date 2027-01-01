
import {
  useEffect,
  useState,
  useCallback,
  useRef,
} from "react";

import { listen } from "@tauri-apps/api/event";
import { invoke } from "@tauri-apps/api/core";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

import type { ClipboardEntry } from "../types/clipboard";

export function useClipboard() {
  const [history, setHistory] =
    useState<ClipboardEntry[]>([]);

  const [monitoring, setMonitoring] =
    useState(false);

  const [ready, setReady] = useState(false);
  const [error, setError] = useState("");

  const requestId = useRef(0);
  const toggling = useRef(false);

  // Retrieve clipboard history from SQLite
  const loadHistory = useCallback(async () => {
    const currentRequest = ++requestId.current;

    try {
      const items = await invoke<ClipboardEntry[]>(
        "get_history"
      );

      // Ignore outdated responses
      if (currentRequest === requestId.current) {
        setHistory(items);
        setError("");
      }

      return true;
    } catch (err) {
      if (currentRequest === requestId.current) {
        setError(String(err));
      }

      return false;
    }
  }, []);

  // Load history and register event listeners
  useEffect(() => {
    let disposed = false;
    const cleanups: (() => void)[] = [];

    async function initialize() {
      try {
        const unlistenHistory = await listen(
          "history-updated",
          () => {
            if (!disposed) {
              void loadHistory();
            }
          }
        );

        if (disposed) {
          unlistenHistory();
          return;
        }

        cleanups.push(unlistenHistory);

        const unlistenError = await listen<string>(
          "history-error",
          (event) => {
            if (!disposed) {
              setError(event.payload);
            }
          }
        );

        if (disposed) {
          unlistenError();
          return;
        }

        cleanups.push(unlistenError);

        await loadHistory();

        const enabled = await invoke<boolean>(
          "get_monitoring"
        );

        if (!disposed) {
          setMonitoring(enabled);
          setReady(true);
        }
      } catch (err) {
        if (!disposed) {
          setError(String(err));
        }
      }
    }

    void initialize();

    return () => {
      disposed = true;
      requestId.current++;

      cleanups.forEach((cleanup) => cleanup());
    };
  }, [loadHistory]);

  // Start or pause monitoring
  async function toggleMonitoring() {
    if (toggling.current) return;

    toggling.current = true;

    try {
      const next = !monitoring;

      await invoke("set_monitoring", {
        enabled: next,
      });

      setMonitoring(next);
      setError("");
    } catch (err) {
      setError(String(err));
    } finally {
      toggling.current = false;
    }
  }

  // Copy a saved item
  async function copyItem(
    content: string
  ): Promise<boolean> {
    try {
      await writeText(content);
      setError("");

      return true;
    } catch (err) {
      setError(String(err));

      return false;
    }
  }

  // Delete an item from SQLite
  async function deleteItem(id: string) {
    try {
      await invoke("delete_item", { id });
      await loadHistory();
    } catch (err) {
      setError(String(err));
    }
  }

  // Toggle the pin status in SQLite
  async function togglePin(id: string) {
    try {
      await invoke("toggle_pin", { id });
      await loadHistory();
    } catch (err) {
      setError(String(err));
    }
  }

  // Clear the entire SQLite history
  async function clearHistory(): Promise<boolean> {
    try {
      await invoke("clear_history");

      await loadHistory();

      return true;
    } catch (err) {
      setError(String(err));

      return false;
    }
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
    loadHistory,
  };
}
