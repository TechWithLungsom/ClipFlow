
export interface ClipboardEntry {
  id: string;
  content: string;
  type: "text" | "link";
  createdAt: number;
  pinned: boolean;
}

export type ClipboardFilter =
  | "all"
  | "text"
  | "link"
  | "pinned";
