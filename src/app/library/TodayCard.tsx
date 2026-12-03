"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import type { CollectionItem } from "@/lib/collection";
import { localDay, todaysDeck } from "@/lib/review";
import { CardFront, TYPE_LABEL } from "@/components/ItemCard";

// The home page's "today" panel: how many cards are waiting and a peek at the first one.
// The set changes each day and favours what's due or was hard to remember.
export function TodayCard({
  items,
  userId,
}: {
  items: CollectionItem[];
  userId: string;
}) {
  const [deck, setDeck] = useState<CollectionItem[] | null>(null);
  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- uses the browser's local date, once
    setDeck(todaysDeck(items, localDay(), userId));
  }, [items, userId]);

  if (items.length === 0) {
    return (
      <section className="mb-8 rounded-3xl bg-accent-soft p-5">
        <p className="text-xs font-semibold tracking-wider text-accent uppercase">
          Daily review
        </p>
        <p className="mt-1">
          Highlight sentences and save words, notes and fact checks while you
          read. Each day a few of them come back here, spaced out so you
          remember them.
        </p>
      </section>
    );
  }
  if (!deck)
    return (
      <div className="mb-8 h-44 animate-pulse rounded-3xl bg-paper-raised" />
    );

  const first = deck[0];
  const due = deck.filter((i) => i.state).length;
  return (
    <section className="mb-8 overflow-hidden rounded-3xl bg-accent-soft">
      <div className="flex flex-wrap items-center justify-between gap-3 px-5 pt-5">
        <div>
          <p className="text-xs font-semibold tracking-wider text-accent uppercase">
            Today&apos;s review
          </p>
          <p className="font-display text-xl font-semibold">
            {deck.length} {deck.length === 1 ? "card" : "cards"}
            <span className="ml-2 font-sans text-sm font-normal text-ink-soft">
              {due ? `${due} to refresh, ${deck.length - due} new` : "all new"}
            </span>
          </p>
        </div>
        <Link
          href="/review"
          className="rounded-full bg-accent px-5 py-2.5 font-medium text-accent-ink"
        >
          Start
        </Link>
      </div>
      {first && (
        <Link
          href="/review"
          className="m-3 block rounded-2xl bg-paper-raised p-4 sm:p-5"
        >
          <p className="mb-2 text-xs font-semibold text-ink-soft">
            {TYPE_LABEL[first.type]}
          </p>
          <div className="line-clamp-5">
            <CardFront item={first} />
          </div>
        </Link>
      )}
    </section>
  );
}
