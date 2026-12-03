"use client";

import { useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CollectionItem } from "@/lib/collection";
import type { Definition, FactCheck } from "@/lib/insights";
import { Quote, Source, scoreColor } from "@/components/ItemCard";

type Tab = "highlight" | "note" | "word" | "fact" | "passage";
const TABS: { id: Tab; label: string; empty: string }[] = [
  {
    id: "highlight",
    label: "Highlights",
    empty: "Select text while reading and pick a colour to highlight it.",
  },
  {
    id: "note",
    label: "Notes",
    empty: "Tap a sentence while reading and choose Note.",
  },
  {
    id: "word",
    label: "Words",
    empty: "Look up a word while reading, then tap Save this word.",
  },
  {
    id: "fact",
    label: "Facts",
    empty:
      "Fact-check a sentence while reading, then tap Save this fact check.",
  },
  {
    id: "passage",
    label: "Saved",
    empty: "Tap a sentence while reading and choose Save.",
  },
];

// Everything the reader has kept, sorted into tabs and grouped by book.
export function ProfileClient({
  initialItems,
}: {
  initialItems: CollectionItem[];
}) {
  const supabase = useMemo(() => createClient(), []);
  const [items, setItems] = useState(initialItems);
  const [tab, setTab] = useState<Tab>(
    () =>
      TABS.find((t) => initialItems.some((i) => i.type === t.id))?.id ??
      "highlight",
  );
  const [error, setError] = useState<string | null>(null);

  const shown = items.filter((i) => i.type === tab);
  const groups = new Map<string, CollectionItem[]>();
  for (const i of shown) {
    const key = tab === "word" ? "" : (i.book_title ?? "Other");
    groups.set(key, [...(groups.get(key) ?? []), i]);
  }

  async function remove(item: CollectionItem) {
    if (
      !confirm(
        `Delete this ${TABS.find((t) => t.id === item.type)
          ?.label.toLowerCase()
          .replace(/s$/, "")}?`,
      )
    )
      return;
    const prev = items;
    setItems((xs) => xs.filter((x) => x !== item));
    const table = item.kind === "highlight" ? "highlights" : "saved_items";
    const { error: e } = await supabase.from(table).delete().eq("id", item.id);
    if (e) {
      setItems(prev);
      setError(`Couldn't delete that (${e.message}).`);
      return;
    }
    await supabase
      .from("reviews")
      .delete()
      .eq("item_kind", item.kind)
      .eq("item_id", item.id);
  }

  return (
    <div className="mt-6">
      <div
        role="tablist"
        aria-label="Your collection"
        className="-mx-4 flex gap-1 overflow-x-auto px-4 pb-1 [scrollbar-width:none]"
      >
        {TABS.map((t) => {
          const n = items.filter((i) => i.type === t.id).length;
          return (
            <button
              key={t.id}
              role="tab"
              type="button"
              aria-selected={tab === t.id}
              onClick={() => setTab(t.id)}
              className={`shrink-0 rounded-full px-4 py-2 text-sm font-medium ${
                tab === t.id
                  ? "bg-accent text-accent-ink"
                  : "bg-paper-raised text-ink-soft ring-1 ring-line hover:text-ink"
              }`}
            >
              {t.label}{" "}
              <span className="ml-0.5 tabular-nums opacity-70">{n}</span>
            </button>
          );
        })}
      </div>
      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      {shown.length === 0 ? (
        <p className="mt-8 text-ink-soft">
          {TABS.find((t) => t.id === tab)?.empty}
        </p>
      ) : tab === "word" ? (
        <ul className="mt-6 grid gap-3 sm:grid-cols-2">
          {shown.map((i) => (
            <Entry key={i.id} item={i} onRemove={remove} />
          ))}
        </ul>
      ) : (
        [...groups].map(([book, list]) => (
          <section key={book} className="mt-8">
            <h2 className="mb-3 font-display text-xl font-semibold">{book}</h2>
            <ul className="grid gap-3 sm:grid-cols-2">
              {list
                .sort((a, b) => (a.page ?? 0) - (b.page ?? 0))
                .map((i) => (
                  <Entry key={i.id} item={i} onRemove={remove} />
                ))}
            </ul>
          </section>
        ))
      )}
    </div>
  );
}

function Entry({
  item,
  onRemove,
}: {
  item: CollectionItem;
  onRemove: (i: CollectionItem) => void;
}) {
  return (
    <li className="flex flex-col rounded-2xl bg-paper-raised p-4 ring-1 ring-line">
      <div className="flex-1">
        {item.type === "word" ? (
          <Word item={item} />
        ) : item.type === "fact" ? (
          <Fact item={item} />
        ) : null}
        {item.type !== "word" && item.type !== "fact" && (
          <div className="line-clamp-6 text-base">
            <Quote text={item.quote} color={item.color} />
          </div>
        )}
        {item.note && item.type === "note" && (
          <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm leading-relaxed">
            {item.note}
          </p>
        )}
      </div>
      <div className="mt-3 flex items-center justify-between gap-2">
        <span className="min-w-0 truncate">
          <Source item={item} short={item.type !== "word"} />
        </span>
        <span className="flex items-center gap-2 text-xs text-ink-soft">
          {new Date(item.created_at).toLocaleDateString(undefined, {
            day: "numeric",
            month: "short",
          })}
          <button
            type="button"
            onClick={() => onRemove(item)}
            className="rounded-full p-1.5 hover:bg-line hover:text-danger"
            aria-label="Delete"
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
        </span>
      </div>
    </li>
  );
}

function Word({ item }: { item: CollectionItem }) {
  const d = item.data as Definition | null;
  const first = d?.meanings?.[0];
  return (
    <div>
      <p className="font-display text-2xl font-semibold">
        {item.quote}
        {first && (
          <span className="ml-2 font-sans text-sm font-normal text-accent italic">
            {first.partOfSpeech}
          </span>
        )}
      </p>
      <p className="mt-1 line-clamp-3 text-sm leading-relaxed">
        {first?.definitions?.[0]?.definition ?? d?.inContext}
      </p>
    </div>
  );
}

function Fact({ item }: { item: CollectionItem }) {
  const f = item.data as FactCheck | null;
  const color = scoreColor(f?.score);
  return (
    <div>
      <p
        className="mb-2 flex items-center gap-2 text-sm font-semibold"
        style={{ color }}
      >
        <span className="font-display text-2xl">{f?.score ?? "–"}</span>
        {f?.verdict}
      </p>
      <div className="line-clamp-4 text-base">
        <Quote text={item.quote} />
      </div>
      {f?.summary && (
        <p className="mt-2 line-clamp-3 text-sm text-ink-soft">{f.summary}</p>
      )}
    </div>
  );
}
