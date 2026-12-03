"use client";

import { useEffect, useState, type ReactNode } from "react";
import type { Chapter } from "@/lib/pdf";
import type { Highlight } from "@/lib/highlights";
import { TEXT_SIZES, type ReaderSettings, type ReaderTheme } from "./useReaderSettings";
import { Icon } from "./Icon";

// A sheet that slides up from the bottom on phones and sits centred on bigger screens.
export function Sheet({
  open,
  title,
  onClose,
  children,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, onClose]);

  if (!open) return null;
  return (
    <div className="fixed inset-0 z-50 flex items-end justify-center sm:items-center" role="dialog" aria-modal="true" aria-label={title}>
      <button type="button" className="absolute inset-0 bg-black/40" onClick={onClose} aria-label="Close" />
      <div className="relative flex max-h-[85dvh] w-full flex-col rounded-t-3xl bg-paper text-ink shadow-2xl sm:max-w-md sm:rounded-3xl">
        <div className="flex items-center justify-between px-5 pt-4 pb-2">
          <h2 className="font-display text-xl font-semibold">{title}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="close" />
          </button>
        </div>
        <div className="overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">{children}</div>
      </div>
    </div>
  );
}

export function ContentsPanel({
  chapters,
  page,
  numPages,
  onGo,
}: {
  chapters: Chapter[];
  page: number;
  numPages: number;
  onGo: (page: number) => void;
}) {
  const [value, setValue] = useState(String(page));
  const current = [...chapters].reverse().find((c) => c.page <= page);

  return (
    <div>
      <form
        className="flex items-center gap-2 pb-4"
        onSubmit={(e) => {
          e.preventDefault();
          const n = parseInt(value, 10);
          if (n >= 1 && n <= numPages) onGo(n);
        }}
      >
        <label className="text-sm text-ink-soft" htmlFor="goto">
          Go to page
        </label>
        <input
          id="goto"
          inputMode="numeric"
          value={value}
          onChange={(e) => setValue(e.target.value.replace(/\D/g, ""))}
          className="w-20 rounded-xl border border-line bg-paper-raised px-3 py-2 text-center tabular-nums outline-none focus:border-accent"
        />
        <span className="text-sm text-ink-soft">of {numPages}</span>
        <button type="submit" className="ml-auto rounded-full bg-accent px-4 py-2 text-sm font-medium text-accent-ink">
          Go
        </button>
      </form>

      {chapters.length > 0 ? (
        <ul className="border-t border-line">
          {chapters.map((c, i) => (
            <li key={i}>
              <button
                type="button"
                onClick={() => onGo(c.page)}
                className={`flex w-full items-baseline gap-3 border-b border-line py-3 text-left ${
                  c === current ? "font-semibold text-accent" : ""
                }`}
                style={{ paddingLeft: c.depth * 16 }}
              >
                <span className="flex-1">{c.title}</span>
                <span className="text-xs text-ink-soft tabular-nums">{c.page}</span>
              </button>
            </li>
          ))}
        </ul>
      ) : (
        <div className="border-t border-line pt-4">
          <p className="mb-3 text-sm text-ink-soft">This PDF has no chapter list, so here are its pages.</p>
          <div className="grid grid-cols-6 gap-2">
            {Array.from({ length: numPages }, (_, i) => i + 1).map((n) => (
              <button
                key={n}
                type="button"
                onClick={() => onGo(n)}
                className={`rounded-lg py-2 text-sm tabular-nums ${
                  n === page ? "bg-accent text-accent-ink" : "bg-paper-raised hover:bg-line"
                }`}
              >
                {n}
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

const THEMES: { id: ReaderTheme; label: string; swatch: string; ink: string }[] = [
  { id: "auto", label: "Auto", swatch: "linear-gradient(135deg,#ffffff 50%,#121110 50%)", ink: "#1f1a17" },
  { id: "light", label: "Light", swatch: "#ffffff", ink: "#1f1a17" },
  { id: "sepia", label: "Sepia", swatch: "#f4ecd8", ink: "#3b2f22" },
  { id: "dark", label: "Dark", swatch: "#121110", ink: "#e6e1d9" },
];

export function SettingsPanel({
  settings,
  onChange,
}: {
  settings: ReaderSettings;
  onChange: (patch: Partial<ReaderSettings>) => void;
}) {
  const reflow = settings.layout === "reflow";
  return (
    <div className="flex flex-col gap-6 pb-2">
      <section>
        <h3 className="mb-2 text-sm font-medium text-ink-soft">Layout</h3>
        <div className="grid grid-cols-2 gap-2">
          {(
            [
              ["page", "Original page", "Exactly like the PDF"],
              ["reflow", "Reading mode", "Text only, easy to resize"],
            ] as const
          ).map(([id, label, hint]) => (
            <button
              key={id}
              type="button"
              onClick={() => onChange({ layout: id })}
              aria-pressed={settings.layout === id}
              className={`rounded-xl border-2 px-3 py-2.5 text-left ${settings.layout === id ? "border-accent" : "border-line"}`}
            >
              <span className="block font-medium">{label}</span>
              <span className="block text-xs text-ink-soft">{hint}</span>
            </button>
          ))}
        </div>
      </section>

      <section className={reflow ? "" : "pointer-events-none opacity-40"} inert={!reflow}>
        <h3 className="mb-2 text-sm font-medium text-ink-soft">
          Text size{!reflow && " (reading mode only)"}
        </h3>
        <div className="flex items-center gap-3">
          <button
            type="button"
            className="icon-btn border border-line"
            disabled={settings.size <= 0}
            onClick={() => onChange({ size: settings.size - 1 })}
            aria-label="Smaller text"
          >
            <span className="text-sm font-semibold">A</span>
          </button>
          <div className="flex flex-1 justify-between px-1">
            {TEXT_SIZES.map((_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full ${i <= settings.size ? "bg-accent" : "bg-line"}`}
              />
            ))}
          </div>
          <button
            type="button"
            className="icon-btn border border-line"
            disabled={settings.size >= TEXT_SIZES.length - 1}
            onClick={() => onChange({ size: settings.size + 1 })}
            aria-label="Bigger text"
          >
            <span className="text-xl font-semibold">A</span>
          </button>
        </div>
      </section>

      <section className={reflow ? "" : "pointer-events-none opacity-40"} inert={!reflow}>
        <h3 className="mb-2 text-sm font-medium text-ink-soft">Font{!reflow && " (reading mode only)"}</h3>
        <div className="grid grid-cols-2 gap-2">
          {(["serif", "sans"] as const).map((f) => (
            <button
              key={f}
              type="button"
              onClick={() => onChange({ font: f })}
              className={`rounded-xl border-2 py-3 text-lg ${f === "serif" ? "font-reading" : "font-sans"} ${
                settings.font === f ? "border-accent" : "border-line"
              }`}
            >
              {f === "serif" ? "Classic" : "Modern"}
            </button>
          ))}
        </div>
      </section>

      <section>
        <h3 className="mb-2 text-sm font-medium text-ink-soft">Theme</h3>
        <div className="grid grid-cols-4 gap-2">
          {THEMES.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => onChange({ theme: t.id })}
              className="flex flex-col items-center gap-1.5 text-sm"
              aria-pressed={settings.theme === t.id}
            >
              <span
                className={`flex h-12 w-12 items-center justify-center rounded-full border-2 font-reading ${
                  settings.theme === t.id ? "border-accent" : "border-line"
                }`}
                style={{ background: t.swatch, color: t.ink }}
              >
                {t.id === "auto" ? "" : "Aa"}
              </span>
              {t.label}
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}

export function HighlightsPanel({
  highlights,
  onGo,
  onRemove,
}: {
  highlights: Highlight[];
  onGo: (h: Highlight) => void;
  onRemove: (h: Highlight) => void;
}) {
  if (!highlights.length) {
    return (
      <p className="pb-4 text-ink-soft">
        No highlights yet. Select some text while reading, then pick a colour to highlight it.
      </p>
    );
  }
  const sorted = [...highlights].sort((a, b) => a.page - b.page || a.start_offset - b.start_offset);
  return (
    <ul className="flex flex-col gap-3 pb-2">
      {sorted.map((h) => (
        <li key={h.id} className="flex items-start gap-2 rounded-2xl bg-paper-raised p-3">
          <button type="button" onClick={() => onGo(h)} className="flex-1 text-left">
            <span className="text-xs font-semibold text-ink-soft uppercase">Page {h.page}</span>
            <span className={`hl hl-${h.color} mt-1 line-clamp-4 font-reading leading-relaxed`}>{h.text}</span>
          </button>
          <button
            type="button"
            className="icon-btn h-8 w-8 text-ink-soft"
            onClick={() => onRemove(h)}
            aria-label="Remove highlight"
          >
            <Icon name="trash" size={16} />
          </button>
        </li>
      ))}
    </ul>
  );
}
