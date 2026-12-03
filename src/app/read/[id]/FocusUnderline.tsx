"use client";

import { useLayoutEffect, useRef, useState } from "react";

type Line = { left: number; top: number; width: number };

// Draws a dotted underline under part of the page's text (the sentence that was tapped).
// It works in both layouts: it finds the text through the data-s character positions.
export function FocusUnderline({
  root,
  start,
  end,
}: {
  root: React.RefObject<HTMLDivElement | null>;
  start: number;
  end: number;
}) {
  const self = useRef<HTMLDivElement>(null);
  const [lines, setLines] = useState<Line[]>([]);

  useLayoutEffect(() => {
    function measure() {
      const layer = root.current;
      const box = self.current?.parentElement?.getBoundingClientRect();
      if (!layer || !box) return;
      const rects: DOMRect[] = [];
      for (const el of Array.from(layer.querySelectorAll<HTMLElement>("[data-s]"))) {
        const s = Number(el.dataset.s);
        const node = el.firstChild;
        const len = node?.textContent?.length ?? 0;
        if (!node || node.nodeType !== Node.TEXT_NODE || s >= end || s + len <= start) continue;
        const range = document.createRange();
        range.setStart(node, Math.max(0, start - s));
        range.setEnd(node, Math.min(len, end - s));
        for (const r of Array.from(range.getClientRects())) if (r.width >= 1) rects.push(r);
      }
      // Join pieces that sit on the same line, so the underline doesn't break between words.
      const out: Line[] = [];
      for (const r of rects.sort((a, b) => a.bottom - b.bottom || a.left - b.left)) {
        const top = r.bottom - box.top;
        const last = out.at(-1);
        if (last && Math.abs(last.top - top) < Math.max(3, r.height * 0.4)) {
          const right = Math.max(last.left + last.width, r.right - box.left);
          last.left = Math.min(last.left, r.left - box.left);
          last.width = right - last.left;
        } else {
          out.push({ left: r.left - box.left, top, width: r.width });
        }
      }
      setLines(out);
    }
    measure();
    window.addEventListener("resize", measure);
    return () => window.removeEventListener("resize", measure);
  }, [root, start, end]);

  return (
    <div ref={self} className="pointer-events-none absolute inset-0 z-[3]" aria-hidden="true">
      {lines.map((l, i) => (
        <span
          key={i}
          className="absolute border-b-2 border-dotted border-accent"
          style={{ left: l.left, top: l.top + 1, width: l.width }}
        />
      ))}
    </div>
  );
}
