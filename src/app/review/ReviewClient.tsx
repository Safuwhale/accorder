"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { CollectionItem } from "@/lib/collection";
import { grade, localDay, todaysDeck, type Rating } from "@/lib/review";
import { CardBack, CardFront, Source, TYPE_LABEL } from "@/components/ItemCard";

const RATINGS: { id: Rating; label: string; hint: string; cls: string }[] = [
  {
    id: "again",
    label: "Forgot",
    hint: "Tomorrow",
    cls: "bg-[#c2412f]/12 text-[#b03a2a]",
  },
  {
    id: "hard",
    label: "Hard",
    hint: "Soon",
    cls: "bg-[#c98a14]/15 text-[#9a6a0f]",
  },
  {
    id: "good",
    label: "Knew it",
    hint: "Later",
    cls: "bg-accent text-accent-ink",
  },
];

// Today's cards, one at a time: think, reveal, then say how well you remembered.
export function ReviewClient({
  items,
  userId,
  missing,
}: {
  items: CollectionItem[];
  userId: string;
  missing: string[];
}) {
  const supabase = useMemo(() => createClient(), []);
  // The deck depends on the reader's own date, so it's worked out in the browser once.
  const [deck, setDeck] = useState<CollectionItem[] | null>(null);
  const [index, setIndex] = useState(0);
  const [revealed, setRevealed] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [tally, setTally] = useState<Record<Rating, number>>({
    again: 0,
    hard: 0,
    good: 0,
  });

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- uses the browser's local date, once
    setDeck(todaysDeck(items, localDay(), userId));
  }, [items, userId]);

  if (!deck)
    return (
      <div className="mt-10 h-72 animate-pulse rounded-3xl bg-paper-raised" />
    );

  if (items.length === 0) {
    return (
      <Empty title="Nothing to review yet">
        Highlight sentences, save words, notes and fact checks while you read.
        They&apos;ll show up here a few at a time, spaced out so they stick.
      </Empty>
    );
  }

  const card = deck[index];
  if (!card) {
    return (
      <Empty title="All done for today">
        You went through {deck.length} {deck.length === 1 ? "card" : "cards"}:{" "}
        {tally.good} remembered, {tally.hard} hard, {tally.again} to see again
        tomorrow. Come back tomorrow for a new set.
      </Empty>
    );
  }

  async function rate(r: Rating) {
    const next = grade(card.state, card, r, localDay());
    setTally((t) => ({ ...t, [r]: t[r] + 1 }));
    setRevealed(false);
    setIndex((i) => i + 1);
    const { error: e } = await supabase
      .from("reviews")
      .upsert({ ...next, user_id: userId });
    if (e) {
      console.error("Accorder review save failed:", e);
      setError(
        missing.includes("005_reviews.sql")
          ? "Your answers aren't being remembered yet: run supabase/005_reviews.sql in Supabase."
          : `Couldn't save your answer (${e.message}).`,
      );
    }
  }

  return (
    <div className="mx-auto mt-6 max-w-xl">
      <div className="mb-3 flex items-center justify-between text-sm text-ink-soft">
        <span>
          Card {index + 1} of {deck.length}
        </span>
        <span className="rounded-full bg-paper-raised px-2.5 py-0.5 text-xs font-semibold ring-1 ring-line">
          {TYPE_LABEL[card.type]}
        </span>
      </div>
      <div className="mb-4 h-1 overflow-hidden rounded-full bg-line">
        <div
          className="h-full bg-accent transition-[width]"
          style={{ width: `${(index / deck.length) * 100}%` }}
        />
      </div>

      <article className="rounded-3xl bg-paper-raised p-6 shadow-sm ring-1 ring-line sm:p-8">
        {revealed ? <CardBack item={card} /> : <CardFront item={card} />}
        <div className="mt-5">
          <Source item={card} />
        </div>
      </article>

      {error && <p className="mt-3 text-sm text-danger">{error}</p>}

      <div className="mt-5">
        {revealed ? (
          <div className="grid grid-cols-3 gap-2">
            {RATINGS.map((r) => (
              <button
                key={r.id}
                type="button"
                onClick={() => rate(r.id)}
                className={`flex flex-col items-center rounded-2xl py-3 font-semibold ${r.cls}`}
              >
                {r.label}
                <span className="text-xs font-normal opacity-80">{r.hint}</span>
              </button>
            ))}
          </div>
        ) : (
          <button
            type="button"
            onClick={() => setRevealed(true)}
            className="w-full rounded-2xl bg-accent py-4 font-semibold text-accent-ink"
          >
            Show answer
          </button>
        )}
      </div>
    </div>
  );
}

function Empty({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <div className="mx-auto mt-16 max-w-md text-center">
      <h2 className="font-display text-2xl font-semibold">{title}</h2>
      <p className="mt-2 text-ink-soft">{children}</p>
      <Link
        href="/library"
        className="mt-6 inline-block rounded-full bg-accent px-5 py-2.5 font-medium text-accent-ink"
      >
        Back to your bookshelf
      </Link>
    </div>
  );
}
