export type Book = {
  id: string;
  title: string;
  file_path: string;
  size_bytes: number | null;
  last_page: number;
  created_at: string;
};

export const MAX_PDF_BYTES = 50 * 1024 * 1024;

// Turns "my_great-book.v2.pdf" into "My great book v2".
export function titleFromFileName(name: string) {
  const base = name.replace(/\.pdf$/i, "").replace(/[_\-.]+/g, " ").replace(/\s+/g, " ").trim();
  return base ? base.charAt(0).toUpperCase() + base.slice(1) : "Untitled book";
}

// Picks a stable cover colour for a book from its title.
const COVERS = ["#1e4d45", "#7a2e2e", "#2f3e6b", "#8a5a1c", "#4b3a63", "#2d5a3a", "#6b2f4f"];
export function coverColor(title: string) {
  let hash = 0;
  for (const ch of title) hash = (hash * 31 + ch.charCodeAt(0)) >>> 0;
  return COVERS[hash % COVERS.length];
}

export function formatSize(bytes: number | null) {
  if (!bytes) return "";
  return bytes > 1024 * 1024
    ? `${(bytes / 1024 / 1024).toFixed(1)} MB`
    : `${Math.max(1, Math.round(bytes / 1024))} KB`;
}
