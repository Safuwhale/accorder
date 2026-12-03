"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import type { SupabaseClient } from "@supabase/supabase-js";

// Draws the first page of a PDF as a small JPEG, used as the book's cover on the shelf.
export async function renderCover(doc: PDFDocumentProxy, width = 360): Promise<Blob | null> {
  try {
    const page = await doc.getPage(1);
    const base = page.getViewport({ scale: 1 });
    const viewport = page.getViewport({ scale: width / base.width });
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(viewport.width);
    canvas.height = Math.round(viewport.height);
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvas, viewport }).promise;
    return await new Promise((resolve) => canvas.toBlob((b) => resolve(b), "image/jpeg", 0.82));
  } catch {
    return null;
  }
}

// Saves the cover next to the book in storage and returns its path.
export async function uploadCover(supabase: SupabaseClient, userId: string, bookId: string, blob: Blob) {
  const path = `${userId}/${bookId}-cover.jpg`;
  const { error } = await supabase.storage.from("books").upload(path, blob, { contentType: "image/jpeg", upsert: true });
  return error ? null : path;
}
