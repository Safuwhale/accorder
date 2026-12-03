"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { toParagraphs, type RawItem } from "./pdfText";
import { getCachedPdf, putCachedPdf } from "./pdfCache";

export type Chapter = { title: string; page: number; depth: number };

let pdfjsPromise: Promise<typeof import("pdfjs-dist")> | null = null;

function loadPdfjs() {
  if (!pdfjsPromise) {
    pdfjsPromise = import("pdfjs-dist").then((pdfjs) => {
      pdfjs.GlobalWorkerOptions.workerSrc = "/pdf.worker.min.mjs";
      return pdfjs;
    });
  }
  return pdfjsPromise;
}

// Starts loading a PDF. Uses this device's saved copy when there is one, otherwise
// downloads it (only the parts needed first) and saves a copy for next time.
// Call close() when done to free memory.
export function openPdf(url: string, cacheKey: string, onProgress?: (fraction: number) => void) {
  let task: { destroy: () => Promise<void> } | null = null;
  let closed = false;
  const doc = (async () => {
    const [pdfjs, cached] = await Promise.all([loadPdfjs(), getCachedPdf(cacheKey)]);
    if (cached) {
      const loading = pdfjs.getDocument({ data: cached });
      task = loading;
      if (closed) loading.destroy();
      return loading.promise;
    }
    const loading = pdfjs.getDocument({ url, rangeChunkSize: 256 * 1024 });
    task = loading;
    if (closed) loading.destroy();
    loading.onProgress = ({ loaded, total }: { loaded: number; total: number }) => {
      if (total) onProgress?.(Math.min(1, loaded / total));
    };
    const d = await loading.promise;
    // Save a full copy in the background once the whole file has arrived.
    d.getData()
      .then((bytes) => putCachedPdf(cacheKey, bytes))
      .catch(() => {});
    return d;
  })();
  return {
    doc,
    close: () => {
      closed = true;
      task?.destroy();
    },
  };
}

// Opens a PDF that is already in memory (used right after picking a file).
export async function openPdfData(data: Uint8Array) {
  const pdfjs = await loadPdfjs();
  const task = pdfjs.getDocument({ data });
  return { doc: await task.promise, close: () => task.destroy() };
}

// Reads one page and returns its text as paragraphs.
export async function readPage(doc: PDFDocumentProxy, pageNumber: number): Promise<string[]> {
  const page = await doc.getPage(pageNumber);
  const content = await page.getTextContent();
  const items: RawItem[] = [];
  for (const it of content.items) {
    if (!("str" in it)) continue;
    items.push({
      str: it.str,
      x: it.transform[4],
      y: it.transform[5],
      h: it.height || Math.abs(it.transform[3]),
      hasEOL: it.hasEOL,
    });
  }
  return toParagraphs(items);
}

// Uses the PDF's own table of contents, if it has one.
export async function readChapters(doc: PDFDocumentProxy): Promise<Chapter[]> {
  const outline = await doc.getOutline().catch(() => null);
  if (!outline) return [];
  const chapters: Chapter[] = [];

  type Node = (typeof outline)[number];
  async function walk(nodes: Node[], depth: number) {
    for (const node of nodes) {
      try {
        let dest = node.dest;
        if (typeof dest === "string") dest = await doc.getDestination(dest);
        const ref = Array.isArray(dest) ? dest[0] : null;
        if (ref != null) {
          const index = typeof ref === "number" ? ref : await doc.getPageIndex(ref);
          chapters.push({ title: node.title.trim() || "Untitled", page: index + 1, depth });
        }
      } catch {
        // Skip entries that point nowhere.
      }
      if (node.items?.length && depth < 2) await walk(node.items, depth + 1);
    }
  }
  await walk(outline, 0);
  return chapters;
}
