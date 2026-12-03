"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MAX_PDF_BYTES, titleFromFileName } from "@/lib/books";
import { openPdfData } from "@/lib/pdf";
import { putCachedPdf } from "@/lib/pdfCache";
import { renderCover, uploadCover } from "@/lib/cover";

export function UploadButton({ userId, variant = "solid" }: { userId: string; variant?: "solid" | "large" }) {
  const input = useRef<HTMLInputElement>(null);
  const router = useRouter();
  const [status, setStatus] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function upload(file: File) {
    setError(null);
    if (file.type !== "application/pdf" && !file.name.toLowerCase().endsWith(".pdf")) {
      setError("That file isn't a PDF.");
      return;
    }
    if (file.size > MAX_PDF_BYTES) {
      setError("That PDF is over 50 MB, which is the limit for now.");
      return;
    }

    setStatus(`Uploading ${file.name}…`);
    const supabase = createClient();
    const bookId = crypto.randomUUID();
    const path = `${userId}/${bookId}.pdf`;

    // The PDF goes straight from the browser to storage, then we record it.
    const { error: uploadError } = await supabase.storage
      .from("books")
      .upload(path, file, { contentType: "application/pdf" });
    if (uploadError) {
      console.error("Accorder upload failed:", uploadError);
      setStatus(null);
      setError(explainUploadError(uploadError.message));
      return;
    }

    // Read the PDF here too: count its pages, draw its cover, and keep a copy on this device.
    setStatus("Preparing the cover…");
    let numPages: number | null = null;
    let coverPath: string | null = null;
    try {
      const bytes = new Uint8Array(await file.arrayBuffer());
      putCachedPdf(bookId, bytes.slice());
      const { doc, close } = await openPdfData(bytes);
      numPages = doc.numPages;
      const cover = await renderCover(doc);
      if (cover) coverPath = await uploadCover(supabase, userId, bookId, cover);
      close();
    } catch (err) {
      console.error("Accorder cover failed:", err);
    }

    const base = { id: bookId, title: titleFromFileName(file.name), file_path: path, size_bytes: file.size };
    let { error: insertError } = await supabase
      .from("books")
      .insert({ ...base, num_pages: numPages, cover_path: coverPath, last_opened_at: new Date().toISOString() });
    // Before supabase/004 is run, the shelf columns don't exist yet: save without them.
    if (insertError?.message.includes("column")) ({ error: insertError } = await supabase.from("books").insert(base));
    if (insertError) {
      console.error("Accorder save failed:", insertError);
      await supabase.storage.from("books").remove([path]);
      setStatus(null);
      setError(`Couldn't add the book to your library (${insertError.message}).`);
      return;
    }

    setStatus(null);
    router.refresh();
  }

  const busy = status !== null;

  return (
    <div className={variant === "large" ? "flex flex-col items-center" : "flex flex-col items-end"}>
      <input
        ref={input}
        type="file"
        accept="application/pdf,.pdf"
        className="hidden"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = "";
          if (file) upload(file);
        }}
      />
      <button
        type="button"
        disabled={busy}
        onClick={() => input.current?.click()}
        className="inline-flex items-center gap-2 rounded-full bg-accent px-5 py-2.5 font-medium text-accent-ink hover:opacity-90 disabled:opacity-60"
      >
        <svg width="16" height="16" viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M8 3v10M3 8h10" />
        </svg>
        {busy ? "Uploading…" : "Add a PDF"}
      </button>
      <p className="mt-2 min-h-5 text-sm" aria-live="polite">
        {status && <span className="text-ink-soft">{status}</span>}
        {error && <span className="text-danger">{error}</span>}
      </p>
    </div>
  );
}

// Turns Supabase's error into something a reader can act on, keeping the original text.
function explainUploadError(message: string) {
  const m = message.toLowerCase();
  if (m.includes("bucket not found"))
    return "Upload failed: the \"books\" storage bucket doesn't exist yet. Run supabase/001_schema.sql in Supabase.";
  if (m.includes("row-level security") || m.includes("unauthorized") || m.includes("policy"))
    return "Upload failed: storage permissions aren't set up. Run supabase/001_schema.sql in Supabase.";
  if (m.includes("exceeded") || m.includes("too large") || m.includes("size"))
    return "Upload failed: that file is too large for your storage settings.";
  if (m.includes("mime") || m.includes("type"))
    return "Upload failed: storage only accepts PDF files.";
  return `Upload failed: ${message}`;
}
