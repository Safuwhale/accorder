"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { toParagraphs, type RawItem } from "./pdfText";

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

// Starts loading a PDF. Call close() when done to free memory.
export function openPdf(url: string) {
  let task: { destroy: () => Promise<void> } | null = null;
  let closed = false;
  const doc = loadPdfjs().then((pdfjs) => {
    const loading = pdfjs.getDocument({ url });
    task = loading;
    if (closed) loading.destroy();
    return loading.promise;
  });
  return {
    doc,
    close: () => {
      closed = true;
      task?.destroy();
    },
  };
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
