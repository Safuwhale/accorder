"use client";

import { useEffect, useState } from "react";
import type { Definition, Explanation, FactCheck } from "@/lib/insights";
import { Sheet } from "./Panels";
import { Icon } from "./Icon";

export type InsightRequest =
  | { kind: "define"; word: string; sentence: string }
  | { kind: "factcheck"; text: string; surrounding: string }
  | { kind: "explain"; text: string; surrounding: string };

type Result =
  | { status: "loading" }
  | { status: "error"; message: string }
  | { status: "done"; data: Definition | FactCheck | Explanation };

// Answers are kept for this visit so asking twice doesn't use more of the free quota.
const cache = new Map<string, Definition | FactCheck | Explanation>();

const TITLES = { define: "Meaning", factcheck: "Fact check", explain: "Context" } as const;
const ENDPOINTS = { define: "/api/define", factcheck: "/api/factcheck", explain: "/api/explain" } as const;

export function InsightSheet({
  request,
  bookTitle,
  onClose,
  onSave,
}: {
  request: InsightRequest | null;
  bookTitle: string;
  onClose: () => void;
  onSave?: (request: InsightRequest, data: Definition | FactCheck | Explanation) => Promise<boolean>;
}) {
  // Which answers were saved this visit, so the button shows "Saved".
  const [saved, setSaved] = useState<Record<string, "saving" | "saved">>({});
  const key = request ? JSON.stringify(request) : "";
  // Answers and errors, by request. No entry yet means it's still loading.
  const [results, setResults] = useState<Record<string, Result>>({});
  const cached = key ? cache.get(key) : undefined;
  const result: Result = cached ? { status: "done", data: cached } : (results[key] ?? { status: "loading" });
  const needsFetch = Boolean(request) && !cached && !results[key];

  useEffect(() => {
    if (!request || !needsFetch) return;
    const controller = new AbortController();
    fetch(ENDPOINTS[request.kind], {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ...request, bookTitle }),
      signal: controller.signal,
    })
      .then(async (res) => {
        const data = await res.json().catch(() => ({}));
        if (!res.ok) throw new Error(data.error || "Something went wrong. Please try again.");
        cache.set(key, data);
        setResults((r) => ({ ...r, [key]: { status: "done", data } }));
      })
      .catch((err: Error) => {
        if (err.name !== "AbortError") setResults((r) => ({ ...r, [key]: { status: "error", message: err.message } }));
      });
    return () => controller.abort();
  }, [request, key, needsFetch, bookTitle]);

  function retry() {
    setResults((r) => {
      const next = { ...r };
      delete next[key];
      return next;
    });
  }

  if (!request) return null;
  const quoted = request.kind === "define" ? null : request.text;

  return (
    <Sheet open title={TITLES[request.kind]} onClose={onClose}>
      {quoted && (
        <blockquote className="mb-4 line-clamp-4 border-l-4 border-accent pl-3 font-reading text-ink-soft italic">
          {quoted}
        </blockquote>
      )}
      {result.status === "loading" && <Loading kind={request.kind} />}
      {result.status === "error" && (
        <div className="pb-2">
          <p className="text-danger">{result.message}</p>
          <button
            type="button"
            onClick={retry}
            className="mt-3 rounded-full border border-line px-4 py-2 text-sm font-medium hover:bg-paper-raised"
          >
            Try again
          </button>
        </div>
      )}
      {result.status === "done" && request.kind === "define" && <DefinitionView d={result.data as Definition} />}
      {result.status === "done" && request.kind === "factcheck" && <FactCheckView f={result.data as FactCheck} />}
      {result.status === "done" && request.kind === "explain" && <ExplanationView e={result.data as Explanation} />}
      {result.status === "done" && onSave && (
        <button
          type="button"
          disabled={Boolean(saved[key])}
          onClick={async () => {
            setSaved((s) => ({ ...s, [key]: "saving" }));
            const ok = await onSave(request, result.data);
            setSaved((s) => {
              const next = { ...s };
              if (ok) next[key] = "saved";
              else delete next[key];
              return next;
            });
          }}
          className="mt-1 mb-2 inline-flex w-full items-center justify-center gap-2 rounded-full bg-accent px-5 py-3 font-medium text-accent-ink disabled:opacity-60"
        >
          <Icon name={saved[key] === "saved" ? "saved" : "bookmark"} size={18} />
          {saved[key] === "saved"
            ? "Saved to your profile"
            : saved[key] === "saving"
              ? "Saving…"
              : request.kind === "define"
                ? "Save this word"
                : request.kind === "factcheck"
                  ? "Save this fact check"
                  : "Save this explanation"}
        </button>
      )}
    </Sheet>
  );
}

function Loading({ kind }: { kind: InsightRequest["kind"] }) {
  const label =
    kind === "define" ? "Looking it up…" : kind === "factcheck" ? "Checking the facts against sources…" : "Thinking about the context…";
  return (
    <div className="pb-4" role="status">
      <p className="mb-4 text-sm text-ink-soft">{label}</p>
      <div className="animate-pulse space-y-3">
        <div className="h-4 w-11/12 rounded bg-line" />
        <div className="h-4 w-full rounded bg-line" />
        <div className="h-4 w-3/4 rounded bg-line" />
      </div>
    </div>
  );
}

function DefinitionView({ d }: { d: Definition }) {
  return (
    <div className="pb-2">
      <p className="font-display text-3xl font-semibold">
        {d.word}
        {d.phonetic && <span className="ml-3 font-sans text-base font-normal text-ink-soft">{d.phonetic}</span>}
      </p>
      {d.inContext && <p className="mt-3 rounded-xl bg-accent-soft p-3 text-sm">{d.inContext}</p>}
      {d.meanings.length === 0 && <p className="mt-3 text-ink-soft">No meaning found for this word.</p>}
      {d.meanings.map((m, i) => (
        <section key={i} className="mt-4">
          <h3 className="text-sm font-semibold text-accent italic">{m.partOfSpeech}</h3>
          <ol className="mt-1 list-decimal space-y-2 pl-5">
            {m.definitions.map((def, j) => (
              <li key={j}>
                {def.definition}
                {def.example && <p className="mt-0.5 text-sm text-ink-soft italic">&ldquo;{def.example}&rdquo;</p>}
              </li>
            ))}
          </ol>
        </section>
      ))}
      <p className="mt-5 text-xs text-ink-soft">
        {d.source === "dictionary"
          ? "From the Free Dictionary."
          : d.source === "wiktionary"
            ? "From Wiktionary."
            : "Explained by AI, so it may not be perfect."}
      </p>
    </div>
  );
}

function scoreColor(score: number | null) {
  if (score == null) return "var(--ink-soft)";
  if (score >= 85) return "#2f8a57";
  if (score >= 65) return "#6a9a2f";
  if (score >= 40) return "#c98a14";
  return "#c2412f";
}

const CLAIM_BADGE: Record<FactCheck["claims"][number]["accurate"], { label: string; cls: string }> = {
  yes: { label: "Accurate", cls: "bg-[#2f8a57]/15 text-[#2f8a57]" },
  partly: { label: "Partly", cls: "bg-[#c98a14]/15 text-[#a87310]" },
  no: { label: "Inaccurate", cls: "bg-[#c2412f]/15 text-[#c2412f]" },
  unclear: { label: "Unclear", cls: "bg-line text-ink-soft" },
};

function FactCheckView({ f }: { f: FactCheck }) {
  const color = scoreColor(f.score);
  const pct = f.score ?? 0;
  return (
    <div className="pb-2">
      <div className="flex items-center gap-4">
        <div
          className="relative grid h-24 w-24 shrink-0 place-items-center rounded-full"
          style={{ background: `conic-gradient(${color} ${pct * 3.6}deg, var(--line) 0deg)` }}
          role="img"
          aria-label={f.score == null ? "No score" : `Accuracy score ${f.score} out of 100`}
        >
          <div className="grid h-[76px] w-[76px] place-items-center rounded-full bg-paper">
            <span className="font-display text-3xl font-semibold" style={{ color }}>
              {f.score ?? "–"}
            </span>
          </div>
        </div>
        <div>
          <p className="text-xs font-semibold tracking-wider text-ink-soft uppercase">Accuracy score</p>
          <p className="font-display text-2xl font-semibold" style={{ color }}>
            {f.verdict}
          </p>
        </div>
      </div>

      {f.summary && <p className="mt-4 leading-relaxed">{f.summary}</p>}

      {f.claims.length > 0 && (
        <section className="mt-5">
          <h3 className="mb-2 text-sm font-medium text-ink-soft">Claims checked</h3>
          <ul className="space-y-2">
            {f.claims.map((c, i) => {
              const badge = CLAIM_BADGE[c.accurate] ?? CLAIM_BADGE.unclear;
              return (
                <li key={i} className="rounded-xl bg-paper-raised p-3">
                  <div className="flex items-start justify-between gap-3">
                    <p className="font-medium">{c.claim}</p>
                    <span className={`shrink-0 rounded-full px-2 py-0.5 text-xs font-semibold ${badge.cls}`}>
                      {badge.label}
                    </span>
                  </div>
                  <p className="mt-1 text-sm text-ink-soft">{c.assessment}</p>
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {f.sources.length > 0 && (
        <section className="mt-5">
          <h3 className="mb-2 text-sm font-medium text-ink-soft">Sources</h3>
          <ul className="space-y-1.5">
            {f.sources.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="text-sm font-medium text-accent underline-offset-4 hover:underline"
                >
                  {s.title}
                </a>
              </li>
            ))}
          </ul>
        </section>
      )}

      <p className="mt-5 text-xs text-ink-soft">
        This score is the AI&apos;s best judgement from web sources, not a guarantee. Check the sources for anything
        important.
      </p>
    </div>
  );
}

function ExplanationView({ e }: { e: Explanation }) {
  return (
    <div className="space-y-5 pb-2">
      {e.meaning && (
        <section>
          <h3 className="mb-1 text-sm font-medium text-ink-soft">What it means</h3>
          <p className="leading-relaxed">{e.meaning}</p>
        </section>
      )}
      {e.background && (
        <section>
          <h3 className="mb-1 text-sm font-medium text-ink-soft">The background</h3>
          <p className="leading-relaxed">{e.background}</p>
        </section>
      )}
      {e.terms.length > 0 && (
        <section>
          <h3 className="mb-2 text-sm font-medium text-ink-soft">Names and ideas</h3>
          <dl className="space-y-2">
            {e.terms.map((t, i) => (
              <div key={i} className="rounded-xl bg-paper-raised p-3">
                <dt className="font-semibold">{t.term}</dt>
                <dd className="text-sm text-ink-soft">{t.explanation}</dd>
              </div>
            ))}
          </dl>
        </section>
      )}
      <p className="text-xs text-ink-soft">Explained by AI, so it may not be perfect.</p>
    </div>
  );
}
