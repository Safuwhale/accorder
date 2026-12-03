"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { bookProgress, coverColor, type Book } from "@/lib/books";
import { deleteBook } from "./actions";

export type ShelfBook = Book & { coverUrl: string | null };

type Tab = "recent" | "all";

// Columns per row at each screen size; must match the grid classes below.
const COLS = { base: 3, sm: 4, md: 5, lg: 6 } as const;
const GRID = "grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6";
// Literal class names so Tailwind keeps them: whether an empty slot shows at each size.
const SHOW = {
  base: ["hidden", "block"],
  sm: ["sm:hidden", "sm:block"],
  md: ["md:hidden", "md:block"],
  lg: ["lg:hidden", "lg:block"],
} as const;

function opened(b: Book) {
  return new Date(b.last_opened_at ?? b.created_at).getTime();
}

export function Shelf({ books }: { books: ShelfBook[] }) {
  const [tab, setTab] = useState<Tab>("recent");
  const sorted =
    tab === "recent"
      ? [...books].sort((a, b) => opened(b) - opened(a))
      : [...books].sort((a, b) =>
          a.title.localeCompare(b.title, undefined, { sensitivity: "base" }),
        );
  const current = [...books]
    .filter((b) => b.last_page > 1)
    .sort((a, b) => opened(b) - opened(a))[0];

  // Empty slots fill the last row so the shelf runs the full width at every screen size.
  const fillers = Array.from({ length: COLS.lg - 1 }, (_, i) => {
    const k = i + 1;
    const cls = (Object.keys(COLS) as (keyof typeof COLS)[]).map((bp) => {
      const need = (COLS[bp] - (sorted.length % COLS[bp])) % COLS[bp];
      return SHOW[bp][k <= need ? 1 : 0];
    });
    return cls.join(" ");
  });

  return (
    <div className="mt-6">
      {current && <ContinueCard book={current} />}

      <div
        role="tablist"
        aria-label="Sort books"
        className="mb-2 inline-flex rounded-full bg-paper-raised p-1 ring-1 ring-line"
      >
        {(
          [
            ["recent", "Recent"],
            ["all", "All books"],
          ] as const
        ).map(([id, label]) => (
          <button
            key={id}
            role="tab"
            type="button"
            aria-selected={tab === id}
            onClick={() => setTab(id)}
            className={`rounded-full px-4 py-1.5 text-sm font-medium ${tab === id ? "bg-accent text-accent-ink" : "text-ink-soft hover:text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      <ul className={`${GRID} gap-y-0`}>
        {sorted.map((book) => (
          <ShelfSlot key={book.id} book={book} />
        ))}
        {fillers.map((cls, i) => (
          <li key={`f${i}`} className={cls} aria-hidden="true">
            <div className="shelf-back aspect-[2/3] w-full pt-6" />
            <div className="shelf-plank" />
            <div className="h-14" />
          </li>
        ))}
      </ul>
    </div>
  );
}

function Cover({
  book,
  className = "",
}: {
  book: ShelfBook;
  className?: string;
}) {
  return (
    <div
      className={`book-spine relative overflow-hidden rounded-r-md rounded-l-sm shadow-[2px_4px_10px_rgba(40,25,10,0.35)] ${className}`}
      style={{ backgroundColor: coverColor(book.title) }}
    >
      {book.coverUrl ? (
        // eslint-disable-next-line @next/next/no-img-element -- signed storage link, not a static asset
        <img
          src={book.coverUrl}
          alt=""
          className="h-full w-full object-cover object-top"
          loading="lazy"
        />
      ) : (
        <div className="flex h-full flex-col justify-between p-3 pl-4 text-white">
          <span className="font-display text-[0.8rem] leading-snug font-semibold [overflow-wrap:anywhere] line-clamp-6 sm:text-base">
            {book.title}
          </span>
          <span className="h-0.5 w-6 rounded bg-white/60" />
        </div>
      )}
    </div>
  );
}

function Progress({ book }: { book: ShelfBook }) {
  const p = bookProgress(book);
  if (p == null) {
    return (
      <p className="text-xs text-ink-soft">
        {book.last_page > 1 ? `Page ${book.last_page}` : "Not started"}
      </p>
    );
  }
  const pct = Math.round(p * 100);
  return (
    <div
      className="flex items-center gap-2"
      title={`Page ${book.last_page} of ${book.num_pages}`}
    >
      <div
        className="h-1.5 flex-1 overflow-hidden rounded-full bg-line"
        role="progressbar"
        aria-valuenow={pct}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-label={`${pct}% read`}
      >
        <div
          className="h-full rounded-full bg-accent"
          style={{ width: `${pct}%` }}
        />
      </div>
      <span className="text-xs text-ink-soft tabular-nums">{pct}%</span>
    </div>
  );
}

function ShelfSlot({ book }: { book: ShelfBook }) {
  const [pending, startTransition] = useTransition();
  return (
    <li className={`group relative ${pending ? "opacity-40" : ""}`}>
      <Link
        href={`/read/${book.id}`}
        className="block"
        aria-label={`Read ${book.title}`}
      >
        <div className="shelf-back flex aspect-[2/3] items-end justify-center px-[9%] pt-6">
          <Cover
            book={book}
            className="aspect-[2/3] w-full transition duration-200 group-hover:-translate-y-1.5 group-hover:shadow-[4px_10px_18px_rgba(40,25,10,0.35)]"
          />
        </div>
        <div className="shelf-plank" />
      </Link>
      <div className="h-14 px-[9%] pt-2">
        <div className="mb-1 flex items-center gap-1">
          <Link
            href={`/read/${book.id}`}
            className="line-clamp-1 flex-1 text-xs font-medium sm:text-sm"
            tabIndex={-1}
          >
            {book.title}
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
            className="-mr-1 shrink-0 rounded-full p-1 text-ink-soft hover:bg-line hover:text-danger focus:opacity-100 [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100"
            aria-label={`Remove ${book.title}`}
            title="Remove from library"
          >
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              aria-hidden="true"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3" />
            </svg>
          </button>
        </div>
        <Progress book={book} />
      </div>
    </li>
  );
}

function ContinueCard({ book }: { book: ShelfBook }) {
  return (
    <Link
      href={`/read/${book.id}`}
      className="mb-6 flex items-center gap-4 rounded-2xl bg-paper-raised p-4 ring-1 ring-line transition hover:ring-accent"
    >
      <Cover book={book} className="aspect-[2/3] w-16 shrink-0" />
      <div className="min-w-0 flex-1">
        <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">
          Continue reading
        </p>
        <p className="mt-0.5 line-clamp-1 font-display text-lg font-semibold">
          {book.title}
        </p>
        <p className="mb-2 text-sm text-ink-soft">
          Page {book.last_page}
          {book.num_pages ? ` of ${book.num_pages}` : ""}
        </p>
        <Progress book={book} />
      </div>
    </Link>
  );
}
