"use client";

import Link from "next/link";
import type { CollectionItem } from "@/lib/collection";
import type { Definition, Explanation, FactCheck } from "@/lib/insights";
import { cloze } from "@/lib/review";

export const TYPE_LABEL: Record<CollectionItem["type"], string> = {
  highlight: "Highlight",
  note: "Note",
  passage: "Saved passage",
  word: "Word",
  fact: "Fact check",
};

export function scoreColor(score: number | null | undefined) {
  if (score == null) return "var(--ink-soft)";
  if (score >= 85) return "#2f8a57";
  if (score >= 65) return "#6a9a2f";
  if (score >= 40) return "#c98a14";
  return "#c2412f";
}

// Where it came from, linking back to that page. "short" shows just the page.
export function Source({
  item,
  short = false,
}: {
  item: CollectionItem;
  short?: boolean;
}) {
  if (!item.book_id || !item.book_title) return null;
  if (short && !item.page) return null;
  return (
    <Link
      href={`/read/${item.book_id}${item.page ? `?page=${item.page}` : ""}`}
      className="text-xs font-medium text-ink-soft underline-offset-4 hover:text-accent hover:underline"
    >
      {short ? `Page ${item.page}` : item.book_title}
      {!short && item.page ? `, page ${item.page}` : ""}
    </Link>
  );
}

// The question side of a review card.
export function CardFront({ item }: { item: CollectionItem }) {
  if (item.type === "word") {
    return (
      <div className="text-center">
        <p className="font-display text-4xl font-semibold">{item.quote}</p>
        <p className="mt-3 text-ink-soft">What does it mean?</p>
      </div>
    );
  }
  if (item.type === "fact") {
    return (
      <div>
        <Quote text={item.quote} />
        <p className="mt-4 text-ink-soft">
          How accurate is this? Make a guess before you look.
        </p>
      </div>
    );
  }
  if (item.type === "note") {
    return (
      <div>
        <Quote text={item.quote} />
        <p className="mt-4 text-ink-soft">What did you note about this?</p>
      </div>
    );
  }
  const gap = cloze(item.quote, item.id);
  if (!gap) {
    return (
      <div>
        <Quote text={item.quote} color={item.color} />
        <p className="mt-4 text-ink-soft">
          Where is this from, and why did it matter to you?
        </p>
      </div>
    );
  }
  return (
    <div>
      <blockquote className="font-reading text-lg leading-relaxed">
        &ldquo;{gap.before}
        <span
          className="inline-block min-w-16 border-b-2 border-accent align-baseline"
          aria-label="missing word"
        >
          &nbsp;
        </span>
        {gap.after}&rdquo;
      </blockquote>
      <p className="mt-4 text-ink-soft">Which word is missing?</p>
    </div>
  );
}

// The answer side.
export function CardBack({ item }: { item: CollectionItem }) {
  if (item.type === "word") return <WordBack item={item} />;
  if (item.type === "fact") return <FactBack item={item} />;
  return (
    <div>
      <Quote text={item.quote} color={item.color} />
      {item.note && (
        <p className="mt-4 rounded-2xl bg-accent-soft p-3 leading-relaxed">
          {item.note}
        </p>
      )}
      {item.type === "passage" &&
        Boolean((item.data as Explanation | null)?.meaning) && (
          <p className="mt-4 text-sm leading-relaxed text-ink-soft">
            {(item.data as Explanation).meaning}
          </p>
        )}
    </div>
  );
}

function WordBack({ item }: { item: CollectionItem }) {
  const d = item.data as Definition | null;
  return (
    <div>
      <p className="font-display text-3xl font-semibold">
        {item.quote}
        {d?.phonetic && (
          <span className="ml-3 font-sans text-base font-normal text-ink-soft">
            {d.phonetic}
          </span>
        )}
      </p>
      {d?.inContext && (
        <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm">
          {d.inContext}
        </p>
      )}
      {(d?.meanings ?? []).slice(0, 2).map((m, i) => (
        <section key={i} className="mt-3">
          <h3 className="text-sm font-semibold text-accent italic">
            {m.partOfSpeech}
          </h3>
          <ol className="mt-1 list-decimal space-y-1 pl-5">
            {m.definitions.slice(0, 2).map((def, j) => (
              <li key={j}>{def.definition}</li>
            ))}
          </ol>
        </section>
      ))}
      {item.note && (
        <p className="mt-3 text-sm text-ink-soft italic">
          &ldquo;{item.note}&rdquo;
        </p>
      )}
    </div>
  );
}

function FactBack({ item }: { item: CollectionItem }) {
  const f = item.data as FactCheck | null;
  const color = scoreColor(f?.score);
  return (
    <div>
      <p className="mb-4 line-clamp-4 font-reading text-ink-soft italic">
        &ldquo;{item.quote}&rdquo;
      </p>
      <div className="flex items-center gap-3">
        <span className="font-display text-4xl font-semibold" style={{ color }}>
          {f?.score ?? "–"}
        </span>
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">
            Accuracy score
          </p>
          <p className="font-semibold" style={{ color }}>
            {f?.verdict}
          </p>
        </div>
      </div>
      {f?.summary && <p className="mt-3 leading-relaxed">{f.summary}</p>}
      {(f?.claims ?? []).slice(0, 3).map((c, i) => (
        <p key={i} className="mt-2 text-sm text-ink-soft">
          <span className="font-medium text-ink">{c.claim}</span> {c.assessment}
        </p>
      ))}
    </div>
  );
}

export function Quote({
  text,
  color,
}: {
  text: string;
  color?: string | null;
}) {
  return (
    <blockquote className="font-reading text-lg leading-relaxed">
      <span className={color ? `hl hl-${color}` : ""}>
        &ldquo;{text}&rdquo;
      </span>
    </blockquote>
  );
}
