"use client";

import { HIGHLIGHT_COLORS, type Highlight, type HighlightColor } from "@/lib/highlights";
import { Icon } from "./Icon";

export type PendingSelection = { start: number; end: number; text: string; highlight?: Highlight };

const LABELS: Record<HighlightColor, string> = {
  yellow: "Yellow",
  green: "Green",
  blue: "Blue",
  pink: "Pink",
};

// The bar that slides up from the bottom when text is selected or a highlight is tapped.
export function SelectionBar({
  selection,
  onColor,
  onCopy,
  onRemove,
  onClose,
  onInsight,
}: {
  selection: PendingSelection;
  onColor: (c: HighlightColor) => void;
  onCopy: () => void;
  onInsight: (kind: "define" | "factcheck" | "explain") => void;
  onRemove?: () => void;
  onClose: () => void;
}) {
  return (
    <div
      className="fixed inset-x-0 bottom-0 z-40 px-3 pb-[max(0.75rem,env(safe-area-inset-bottom))]"
      // Keep the text selected while pressing these buttons on desktop.
      onMouseDown={(e) => e.preventDefault()}
    >
      <div className="mx-auto max-w-xl rounded-2xl border border-line bg-paper-raised p-3 shadow-xl">
        <div className="flex items-start gap-2">
          <p className="line-clamp-2 flex-1 font-reading text-sm text-ink-soft italic">
            &ldquo;{selection.text}&rdquo;
          </p>
          <button type="button" className="icon-btn -mt-1 -mr-1 h-8 w-8" onClick={onClose} aria-label="Close">
            <Icon name="close" size={18} />
          </button>
        </div>
        <div className="mt-3 grid grid-cols-2 gap-2">
          {isShort(selection.text) ? (
            <ActionButton icon="book" label="Meaning" onClick={() => onInsight("define")} />
          ) : (
            <ActionButton icon="check" label="Fact-check" onClick={() => onInsight("factcheck")} />
          )}
          <ActionButton icon="spark" label="Explain" onClick={() => onInsight("explain")} />
        </div>
        <div className="mt-3 flex items-center gap-2">
          {HIGHLIGHT_COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => onColor(c)}
              aria-label={`Highlight ${LABELS[c].toLowerCase()}`}
              className={`hl-${c} h-9 w-9 rounded-full border-2 ${
                selection.highlight?.color === c ? "border-ink" : "border-transparent"
              }`}
            />
          ))}
          <span className="flex-1" />
          <button
            type="button"
            onClick={onCopy}
            className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium hover:bg-paper"
          >
            <Icon name="copy" size={16} /> Copy
          </button>
          {onRemove && (
            <button
              type="button"
              onClick={onRemove}
              className="inline-flex items-center gap-1.5 rounded-full px-3 py-2 text-sm font-medium text-danger hover:bg-paper"
            >
              <Icon name="trash" size={16} /> Remove
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

// A few words: offer a meaning. A longer passage: offer a fact check.
export const isShort = (text: string) => text.trim().split(/\s+/).length <= 3;

function ActionButton({
  icon,
  label,
  onClick,
}: {
  icon: string;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex items-center justify-center gap-1.5 rounded-xl bg-accent-soft px-2 py-2.5 text-sm font-semibold text-accent hover:opacity-90"
    >
      <Icon name={icon} size={16} />
      {label}
    </button>
  );
}
