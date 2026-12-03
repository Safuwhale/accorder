"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import type { Highlight } from "@/lib/highlights";
import type { ReaderTheme } from "./useReaderSettings";
import { FocusUnderline } from "./FocusUnderline";

type Rect = { id: string; color: string; left: number; top: number; width: number; height: number };

// Shows a PDF page exactly as it looks in the file, with an invisible text layer on
// top so text can still be selected, highlighted, looked up and fact-checked.
export function PageView({
  doc,
  page,
  theme,
  highlights,
  onText,
  onHighlightTap,
  textRef,
  focus,
}: {
  doc: PDFDocumentProxy;
  page: number;
  theme: ReaderTheme;
  highlights: Highlight[];
  onText: (page: number, text: string) => void;
  onHighlightTap: (h: Highlight) => void;
  textRef: React.RefObject<HTMLDivElement | null>;
  focus?: { start: number; end: number } | null;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [width, setWidth] = useState(0);
  const [size, setSize] = useState<{ w: number; h: number } | null>(null);
  const [rendered, setRendered] = useState(0);
  const [rects, setRects] = useState<Rect[]>([]);

  // Follow the available width (phone rotation, window resize).
  useLayoutEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const w = Math.round(entry.contentRect.width);
      setWidth((prev) => (Math.abs(prev - w) > 4 ? w : prev));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);

  // Draw the page and its text layer.
  useEffect(() => {
    if (!width) return;
    let cancelled = false;
    let renderTask: { cancel: () => void; promise: Promise<void> } | null = null;
    let textLayer: { cancel: () => void } | null = null;

    (async () => {
      const pdfjs = await import("pdfjs-dist");
      const p = await doc.getPage(page);
      if (cancelled) return;
      const base = p.getViewport({ scale: 1 });
      const scale = width / base.width;
      const viewport = p.getViewport({ scale });
      setSize({ w: viewport.width, h: viewport.height });

      const canvas = canvasRef.current;
      const layer = textRef.current;
      if (!canvas || !layer) return;
      const dpr = Math.min(window.devicePixelRatio || 1, 2.5);
      canvas.width = Math.floor(viewport.width * dpr);
      canvas.height = Math.floor(viewport.height * dpr);
      renderTask = p.render({
        canvas,
        viewport: p.getViewport({ scale: scale * dpr }),
      }) as unknown as { cancel: () => void; promise: Promise<void> };

      const content = await p.getTextContent();
      if (cancelled) return;
      layer.replaceChildren();
      layer.style.setProperty("--scale-factor", String(scale));
      layer.style.setProperty("--total-scale-factor", String(scale));
      const tl = new pdfjs.TextLayer({ textContentSource: content, container: layer, viewport });
      textLayer = tl;
      await tl.render();
      if (cancelled) return;

      // Give every piece of text its character position on the page.
      const items = content.items.filter((it) => "str" in it) as { str: string; hasEOL?: boolean }[];
      let text = "";
      tl.textDivs.forEach((div, i) => {
        div.dataset.s = String(text.length);
        text += tl.textContentItemsStr[i] ?? "";
        const item = items[i];
        if (item?.hasEOL) text += "\n";
        else if (i < tl.textDivs.length - 1 && !/\s$/.test(text)) {
          const next = tl.textContentItemsStr[i + 1] ?? "";
          if (next && !/^\s/.test(next) && onDifferentLine(div, tl.textDivs[i + 1])) text += " ";
        }
      });
      onText(page, text);
      await renderTask.promise.catch(() => {});
      if (!cancelled) setRendered((n) => n + 1);
    })().catch(() => {});

    return () => {
      cancelled = true;
      renderTask?.cancel();
      textLayer?.cancel();
    };
  }, [doc, page, width, onText, textRef]);

  // Work out where highlights sit on the page.
  useEffect(() => {
    const layer = textRef.current;
    const wrap = wrapRef.current;
    if (!layer || !wrap || !rendered) return;
    const frame = requestAnimationFrame(() => {
      const box = wrap.getBoundingClientRect();
      const out: Rect[] = [];
      const divs = Array.from(layer.querySelectorAll<HTMLElement>("[data-s]"));
      for (const h of highlights) {
        for (const div of divs) {
          const s = Number(div.dataset.s);
          const node = div.firstChild;
          const len = node?.textContent?.length ?? 0;
          if (!node || s >= h.end_offset || s + len <= h.start_offset) continue;
          const range = document.createRange();
          range.setStart(node, Math.max(0, h.start_offset - s));
          range.setEnd(node, Math.min(len, h.end_offset - s));
          for (const r of Array.from(range.getClientRects())) {
            if (r.width < 1) continue;
            out.push({ id: h.id, color: h.color, left: r.left - box.left, top: r.top - box.top, width: r.width, height: r.height });
          }
        }
      }
      setRects(out);
    });
    return () => cancelAnimationFrame(frame);
  }, [highlights, rendered, textRef, size]);

  // A tap on a highlight opens it (the overlay itself lets clicks through to the text).
  function onClick(e: React.MouseEvent) {
    const sel = window.getSelection();
    if (sel && !sel.isCollapsed) return;
    const box = wrapRef.current?.getBoundingClientRect();
    if (!box) return;
    const x = e.clientX - box.left;
    const y = e.clientY - box.top;
    const hit = [...rects].reverse().find((r) => x >= r.left && x <= r.left + r.width && y >= r.top && y <= r.top + r.height);
    const h = hit && highlights.find((x) => x.id === hit.id);
    if (h) {
      e.stopPropagation();
      onHighlightTap(h);
    }
  }

  const filter =
    theme === "dark" ? "invert(0.9) hue-rotate(180deg)" : theme === "sepia" ? "sepia(0.35) brightness(0.97)" : undefined;

  return (
    <div ref={wrapRef} className="w-full">
      <div
        className="relative mx-auto overflow-hidden rounded-md bg-white shadow-sm ring-1 ring-line"
        style={{ width: size?.w ?? "100%", height: size?.h ?? (width ? width * 1.3 : 600) }}
        onClick={onClick}
      >
        <canvas
          ref={canvasRef}
          className={`absolute inset-0 h-full w-full transition-opacity duration-150 ${rendered ? "opacity-100" : "opacity-0"} pdf-canvas`}
          style={{ filter }}
          aria-hidden="true"
        />
        {/* Highlights sit under the invisible text so selecting still works. */}
        <div className="pointer-events-none absolute inset-0" style={{ mixBlendMode: theme === "dark" ? "screen" : "multiply" }}>
          {rects.map((r, i) => (
            <span
              key={`${r.id}-${i}`}
              data-hid={r.id}
              className={`hl-${r.color} absolute rounded-[2px]`}
              style={{ left: r.left, top: r.top, width: r.width, height: r.height, opacity: theme === "dark" ? 0.55 : 0.9 }}
            />
          ))}
        </div>
        <div ref={textRef} className="textLayer reader-text" />
        {focus && rendered > 0 && <FocusUnderline root={textRef} start={focus.start} end={focus.end} />}
        {!rendered && <div className="absolute inset-0 animate-pulse bg-paper-raised" aria-label="Loading page" />}
      </div>
    </div>
  );
}

function onDifferentLine(a: HTMLElement, b: HTMLElement) {
  const ra = a.getBoundingClientRect();
  const rb = b.getBoundingClientRect();
  return Math.abs(ra.top - rb.top) > Math.max(2, ra.height * 0.5);
}
