
import { useState } from "react";
import {
  readText,
  writeText,
} from "@tauri-apps/plugin-clipboard-manager";
import "./App.css";

function App() {
  const [clipboard, setClipboard] = useState("");
  const [status, setStatus] = useState("");

  async function readClipboard() {
    try {
      const text = await readText();
      setClipboard(text);
      setStatus("Clipboard captured successfully.");
    } catch (error) {
      setStatus(`Unable to read clipboard: ${error}`);
    }
  }

  async function copyClipboard() {
    try {
      await writeText(clipboard);
      setStatus("Copied successfully.");
    } catch (error) {
      setStatus(`Unable to copy: ${error}`);
    }
  }

  return (
    <main className="container">
      <span className="badge">DEVELOPMENT BUILD</span>

      <h1>ClipFlow.</h1>
      <p>Your clipboard, simplified.</p>

      <textarea
        value={clipboard}
        onChange={(event) =>
          setClipboard(event.target.value)
        }
        placeholder="Your clipboard content appears here..."
      />

      <div className="actions">
        <button onClick={readClipboard}>
          Read Clipboard
        </button>

        <button onClick={copyClipboard}>
          Copy Text
        </button>
      </div>

      <p className="status">{status}</p>

      <footer>Private. Local. Fast.</footer>
    </main>
  );
}

export default App;
