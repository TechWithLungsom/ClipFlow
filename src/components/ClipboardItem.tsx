
import { useState } from "react";
import {
  Copy,
  Pin,
  PinOff,
  Trash2,
  Link,
  FileText,
  Check,
} from "lucide-react";

import type { ClipboardEntry } from "../types/clipboard";

interface Props {
  item: ClipboardEntry;
  onCopy: (content: string) => Promise<boolean>;
  onDelete: (id: string) => void;
  onPin: (id: string) => void;
}

export default function ClipboardItem({
  item,
  onCopy,
  onDelete,
  onPin,
}: Props) {
  const [copied, setCopied] = useState(false);

  async function handleCopy() {
    const success = await onCopy(item.content);

    if (success) {
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    }
  }

  return (
    <article className={`clipboard-item ${
      item.pinned ? "is-pinned" : ""
    }`}>
      <div className="item-icon">
        {item.type === "link" ? (
          <Link size={19} />
        ) : (
          <FileText size={19} />
        )}
      </div>

      <div className="item-content">
        <p className="item-text">{item.content}</p>

        <div className="item-meta">
          <span>{item.type.toUpperCase()}</span>
          <span>·</span>
          <span>
            {new Date(item.createdAt)
              .toLocaleTimeString([], {
                hour: "2-digit",
                minute: "2-digit",
              })}
          </span>
          {item.pinned && <span>· Pinned</span>}
        </div>
      </div>

      <div className="item-actions">
        <button
          className="icon-button"
          onClick={() => onPin(item.id)}
          title={item.pinned ? "Unpin" : "Pin"}
          aria-label={item.pinned ? "Unpin" : "Pin"}
        >
          {item.pinned ? (
            <PinOff size={16} />
          ) : (
            <Pin size={16} />
          )}
        </button>

        <button
          className="icon-button"
          onClick={handleCopy}
          title="Copy"
          aria-label="Copy"
        >
          {copied ? (
            <Check size={16} color="#4ade80" />
          ) : (
            <Copy size={16} />
          )}
        </button>

        <button
          className="icon-button danger"
          onClick={() => onDelete(item.id)}
          title="Delete"
          aria-label="Delete"
        >
          <Trash2 size={16} />
        </button>
      </div>
    </article>
  );
}
