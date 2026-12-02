"use client";

import { useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { MAX_PDF_BYTES, titleFromFileName } from "@/lib/books";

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
    const path = `${userId}/${crypto.randomUUID()}.pdf`;

    // The PDF goes straight from the browser to storage, then we record it.
    const { error: uploadError } = await supabase.storage
      .from("books")
      .upload(path, file, { contentType: "application/pdf" });
    if (uploadError) {
      setStatus(null);
      setError("Upload failed. Please check your connection and try again.");
      return;
    }

    const { error: insertError } = await supabase.from("books").insert({
      title: titleFromFileName(file.name),
      file_path: path,
      size_bytes: file.size,
    });
    if (insertError) {
      await supabase.storage.from("books").remove([path]);
      setStatus(null);
      setError("Couldn't add the book to your library. Please try again.");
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
