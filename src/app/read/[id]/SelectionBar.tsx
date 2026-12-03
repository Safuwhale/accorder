"use client";

import { useState } from "react";
import { HIGHLIGHT_COLORS, type Highlight, type HighlightColor } from "@/lib/highlights";
import { Icon } from "./Icon";

// What the reader picked: dragged-over text, a tapped sentence, or a tapped highlight.
export type PendingSelection = { start: number; end: number; text: string; highlight?: Highlight; tapped?: boolean };

const LABELS: Record<HighlightColor, string> = {
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
};

type Insight = "define" | "factcheck" | "explain";

// The sheet that slides up when text is selected, a sentence is tapped, or a highlight is tapped,
// with the things a reader can do with it (like a Bible app's verse menu).
export function SelectionBar({
  selection,
  onColor,
  onCopy,
  onShare,
  onSave,
  onNote,
  onRemove,
  onClose,
  onInsight,
}: {
  selection: PendingSelection;
  onColor: (c: HighlightColor) => void;
  onCopy: () => void;
  onShare?: () => void;
  onSave: () => void;
  onNote: (note: string) => Promise<boolean>;
  onInsight: (kind: Insight) => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  const [writing, setWriting] = useState(false);
  const [note, setNote] = useState("");
  const [busy, setBusy] = useState(false);
  const short = isShort(selection.text);

  const actions: { icon: string; label: string; onClick: () => void; tone?: "danger" }[] = [
    ...(short
      ? [{ icon: "book", label: "Meaning", onClick: () => onInsight("define") }]
      : [{ icon: "check", label: "Fact-check", onClick: () => onInsight("factcheck") }]),
    { icon: "spark", label: "Explain", onClick: () => onInsight("explain") },
    { icon: "note", label: "Note", onClick: () => setWriting(true) },
    { icon: "bookmark", label: "Save", onClick: onSave },
    { icon: "copy", label: "Copy", onClick: onCopy },
    ...(onShare ? [{ icon: "share", label: "Share", onClick: onShare }] : []),
    ...(onRemove ? [{ icon: "trash", label: "Remove", onClick: onRemove, tone: "danger" as const }] : []),
  ];

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 sm:px-3 sm:pb-3"
      // Keep the text selected while pressing these buttons on desktop.
      onMouseDown={(e) => {
        if (!(e.target instanceof HTMLTextAreaElement)) e.preventDefault();
      }}
      role="dialog"
      aria-label="Actions for the selected text"
    >
      <div className="mx-auto max-w-xl rounded-t-3xl border border-line bg-paper-raised pt-2 pb-[max(0.75rem,env(safe-area-inset-bottom))] shadow-[0_-8px_30px_rgba(0,0,0,0.12)] sm:rounded-3xl">
        <div className="mx-auto mb-2 h-1 w-10 rounded-full bg-line" aria-hidden="true" />
        <div className="flex items-start gap-2 px-4">
          <p className="line-clamp-2 flex-1 font-reading text-sm text-ink-soft italic">&ldquo;{selection.text}&rdquo;</p>
          <button type="button" className="icon-btn -mt-1 -mr-2 h-8 w-8" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>

        {writing ? (
          <form
            className="px-4 pt-3"
            onSubmit={async (e) => {
              e.preventDefault();
              if (!note.trim()) return;
              setBusy(true);
              const ok = await onNote(note.trim());
              setBusy(false);
              if (ok) {
                setNote("");
                setWriting(false);
              }
            }}
          >
            <label htmlFor="note" className="sr-only">
              Your note
            </label>
            <textarea
              id="note"
              autoFocus
              rows={3}
              value={note}
              onChange={(e) => setNote(e.target.value)}
              placeholder="Write what this makes you think…"
              className="w-full resize-none rounded-2xl border border-line bg-paper px-3 py-2.5 outline-none focus:border-accent"
            />
            <div className="mt-2 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setWriting(false)}
                className="rounded-full px-4 py-2 text-sm font-medium text-ink-soft hover:bg-paper"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={busy || !note.trim()}
                className="rounded-full bg-accent px-5 py-2 text-sm font-medium text-accent-ink disabled:opacity-50"
              >
                {busy ? "Saving…" : "Save note"}
              </button>
            </div>
          </form>
        ) : (
          <>
            <div className="mt-3 flex items-center gap-3 px-4" role="group" aria-label="Highlight colour">
              {HIGHLIGHT_COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => onColor(c)}
                  aria-label={`Highlight ${LABELS[c].toLowerCase()}`}
                  aria-pressed={selection.highlight?.color === c}
                  className={`hl-${c} h-10 w-10 rounded-full ring-offset-2 ring-offset-paper-raised ${
                    selection.highlight?.color === c ? "ring-2 ring-ink" : "ring-1 ring-black/5"
                  }`}
                />
              ))}
            </div>
            <div className="mt-3 flex snap-x gap-1 overflow-x-auto px-2 pb-1 [scrollbar-width:none]">
              {actions.map((a) => (
                <button
                  key={a.label}
                  type="button"
                  onClick={a.onClick}
                  className={`flex w-[4.6rem] shrink-0 snap-start flex-col items-center gap-1.5 rounded-2xl py-2 text-xs font-medium hover:bg-paper ${
                    a.tone === "danger" ? "text-danger" : ""
                  }`}
                >
                  <span
                    className={`grid h-11 w-11 place-items-center rounded-full ${
                      a.tone === "danger" ? "bg-danger/10" : "bg-accent-soft text-accent"
                    }`}
                  >
                    <Icon name={a.icon} size={20} />
                  </span>
                  {a.label}
                </button>
              ))}
            </div>
          </>
        )}
      </div>
    </div>
  );
}

// A few words: offer a meaning. A longer passage: offer a fact check.
export const isShort = (text: string) => text.trim().split(/\s+/).length <= 3;
