"use client";

import Link from "next/link";
import { useTransition } from "react";
import { coverColor, formatSize, type Book } from "@/lib/books";
import { deleteBook } from "./actions";

export function BookCard({ book }: { book: Book }) {
  const [pending, startTransition] = useTransition();
  const added = new Date(book.created_at).toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });

  return (
    <li className={`group relative ${pending ? "opacity-40" : ""}`}>
      <Link href={`/read/${book.id}`} className="block">
        <div
          className="flex aspect-[3/4] flex-col justify-between rounded-lg p-4 text-white shadow-sm transition group-hover:-translate-y-0.5 group-hover:shadow-md"
          style={{ backgroundColor: coverColor(book.title) }}
        >
          <span className="font-display text-lg leading-snug font-semibold line-clamp-5">
            {book.title}
          </span>
          <span className="h-1 w-8 rounded bg-white/60" />
        </div>
        <p className="mt-2 line-clamp-1 text-sm font-medium">{book.title}</p>
        <p className="text-xs text-ink-soft">
          {book.last_page > 1 ? `Page ${book.last_page}` : added}
          {book.size_bytes ? ` · ${formatSize(book.size_bytes)}` : ""}
        </p>
      </Link>
      <button
        type="button"
        disabled={pending}
        onClick={() => {
          if (confirm(`Remove "${book.title}" from your library?`)) {
            startTransition(async () => {
              const res = await deleteBook(book.id);
              if (res.error) alert(res.error);
            });
          }
        }}
        className="absolute top-2 right-2 rounded-full bg-black/40 p-1.5 text-white opacity-100 hover:bg-black/60 sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100"
        aria-label={`Remove ${book.title}`}
      >
        <svg width="14" height="14" viewBox="0 0 14 14" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
          <path d="M3 3l8 8M11 3l-8 8" />
        </svg>
      </button>
    </li>
  );
}
