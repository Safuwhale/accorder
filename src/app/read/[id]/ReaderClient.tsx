"use client";

import Link from "next/link";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { PDFDocumentProxy } from "pdfjs-dist";
import { createClient } from "@/lib/supabase/client";
import { renderCover, uploadCover } from "@/lib/cover";
import { openPdf, readChapters, readPage, type Chapter } from "@/lib/pdf";
import {
  PARA_SEP,
  paragraphStarts,
  segmentParagraph,
  type Highlight,
  type HighlightColor,
} from "@/lib/highlights";
import { TEXT_SIZES, useReaderSettings } from "./useReaderSettings";
import { ContentsPanel, HighlightsPanel, SettingsPanel, Sheet } from "./Panels";
import { SelectionBar, type PendingSelection } from "./SelectionBar";
import { PageImage } from "./PageImage";
import { InsightSheet, type InsightRequest } from "./InsightSheet";
import { isShort } from "./SelectionBar";
import { Icon } from "./Icon";
import { PageView } from "./PageView";
import { resolveHighlights } from "@/lib/anchor";
import { saveItem, type NewSavedItem } from "@/lib/saved";
import { FocusUnderline } from "./FocusUnderline";

type Props = {
  book: {
    id: string;
    title: string;
    last_page: number;
    // A page to open instead of where the reader stopped (a link from the profile or review).
    open_page?: number;
    user_id: string;
    shelf: { num_pages: number | null; cover_path: string | null } | null;
  };
  url: string;
  initialHighlights: Highlight[];
};

type Panel = null | "contents" | "settings" | "highlights";

export function ReaderClient({ book, url, initialHighlights }: Props) {
  const supabase = useMemo(() => createClient(), []);
  const [settings, updateSettings] = useReaderSettings();

  const [doc, setDoc] = useState<PDFDocumentProxy | null>(null);
  const [loadError, setLoadError] = useState(false);
  const [numPages, setNumPages] = useState(0);
  const [chapters, setChapters] = useState<Chapter[]>([]);
  const [page, setPage] = useState(Math.max(1, book.open_page || book.last_page || 1));
  const [pages, setPages] = useState<Record<number, string[]>>({});
  const [highlights, setHighlights] = useState<Highlight[]>(initialHighlights);
  const [panel, setPanel] = useState<Panel>(null);
  const [selection, setSelection] = useState<PendingSelection | null>(null);
  const [chromeVisible, setChromeVisible] = useState(true);
  const [flashId, setFlashId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [insight, setInsight] = useState<InsightRequest | null>(null);
  const [loadProgress, setLoadProgress] = useState(0);
  // Text of each page in "original page" layout, as laid out by the PDF text layer.
  const [pageModeText, setPageModeText] = useState<Record<number, string>>({});
  const onPageText = useCallback(
    (n: number, text: string) => setPageModeText((prev) => (prev[n] === text ? prev : { ...prev, [n]: text })),
    [],
  );
  const pageLayout = settings.layout === "page";

  const textRef = useRef<HTMLDivElement>(null);
  const loading = useRef(new Set<number>());

  // ---- Open the PDF ----
  useEffect(() => {
    let cancelled = false;
    const pdf = openPdf(url, book.id, setLoadProgress);
    pdf.doc
      .then(async (d) => {
        if (cancelled) return;
        setDoc(d);
        setNumPages(d.numPages);
        setPage((p) => Math.min(p, d.numPages));
        setChapters(await readChapters(d));
      })
      .catch(() => !cancelled && setLoadError(true));
    return () => {
      cancelled = true;
      pdf.close();
    };
  }, [url, book.id]);

  // ---- Keep the bookshelf up to date: last opened, page count, and a cover for older books ----
  const shelf = book.shelf;
  useEffect(() => {
    if (!doc || !shelf) return;
    let cancelled = false;
    (async () => {
      const patch: Record<string, unknown> = { last_opened_at: new Date().toISOString() };
      if (shelf.num_pages !== doc.numPages) patch.num_pages = doc.numPages;
      if (!shelf.cover_path) {
        const blob = await renderCover(doc);
        if (cancelled) return;
        const path = blob && (await uploadCover(supabase, book.user_id, book.id, blob));
        if (path) patch.cover_path = path;
      }
      if (!cancelled) await supabase.from("books").update(patch).eq("id", book.id);
    })().catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [doc, shelf, book.id, book.user_id, supabase]);

  // ---- Read page text (current page, plus the next one ahead of time) ----
  const ensurePage = useCallback(
    (n: number) => {
      if (!doc || n < 1 || n > doc.numPages || loading.current.has(n)) return;
      loading.current.add(n);
      readPage(doc, n)
        .then((paras) => setPages((prev) => ({ ...prev, [n]: paras })))
        .catch(() => setPages((prev) => ({ ...prev, [n]: [] })));
    },
    [doc],
  );

  useEffect(() => {
    if (pageLayout) return;
    ensurePage(page);
    ensurePage(page + 1);
  }, [page, ensurePage, pageLayout]);

  // ---- Remember where the reader stopped ----
  // Opening a linked page doesn't move the bookmark until the reader turns a page.
  const linkedPage = useRef(book.open_page);
  useEffect(() => {
    if (!numPages) return;
    if (linkedPage.current === page) return;
    linkedPage.current = undefined;
    const t = setTimeout(() => {
      supabase.from("books").update({ last_page: page }).eq("id", book.id).then(() => {});
    }, 800);
    return () => clearTimeout(t);
  }, [page, numPages, book.id, supabase]);

  const paragraphs = pages[page];
  const reflowText = useMemo(() => (paragraphs ?? []).join(PARA_SEP), [paragraphs]);
  const pageText = pageLayout ? (pageModeText[page] ?? "") : reflowText;

  const goTo = useCallback(
    (n: number, scrollTo?: string) => {
      const target = Math.min(Math.max(1, n), numPages || 1);
      setSelection(null);
      window.getSelection()?.removeAllRanges();
      setPage(target);
      setChromeVisible(true);
      if (scrollTo) setFlashId(scrollTo);
      else window.scrollTo({ top: 0 });
    },
    [numPages],
  );

  // Scroll to a highlight picked from the list, once its page is on screen.
  useEffect(() => {
    if (!flashId || !pageText) return;
    const el = document.querySelector(`[data-hid="${flashId}"]`);
    if (!el) return;
    el.scrollIntoView({ block: "center", behavior: "smooth" });
    el.classList.add("hl-flash");
    const t = setTimeout(() => {
      el.classList.remove("hl-flash");
      setFlashId(null);
    }, 1300);
    return () => clearTimeout(t);
  }, [flashId, pageText, page]);

  // ---- Keyboard: left and right arrows turn pages ----
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA" || panel || insight) return;
      if (e.key === "ArrowRight") goTo(page + 1);
      if (e.key === "ArrowLeft") goTo(page - 1);
    }
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [goTo, page, panel, insight]);

  // ---- Hide the top and bottom bars while scrolling down, like a reading app ----
  useEffect(() => {
    let last = window.scrollY;
    function onScroll() {
      const y = window.scrollY;
      if (Math.abs(y - last) < 8) return;
      const nearEnd = window.innerHeight + y >= document.body.scrollHeight - 40;
      setChromeVisible(y < last || y < 60 || nearEnd);
      last = y;
    }
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  // ---- Text selection → highlight bar ----

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    function read() {
      const sel = window.getSelection();
      const root = textRef.current;
      if (!sel || sel.isCollapsed || !sel.rangeCount || !root) {
        setSelection((s) => (s?.highlight || s?.tapped ? s : null));
        return;
      }
      const range = sel.getRangeAt(0);
      if (!root.contains(range.startContainer) || !root.contains(range.endContainer)) return;
      const start = offsetAt(range.startContainer, range.startOffset, "start");
      const end = offsetAt(range.endContainer, range.endOffset, "end");
      if (start == null || end == null || end <= start) return;
      // Trim spaces and paragraph breaks from the edges.
      let a = start;
      let b = end;
      while (a < b && /\s/.test(pageText[a])) a++;
      while (b > a && /\s/.test(pageText[b - 1])) b--;
      if (b <= a) return;
      // Snap to whole words, so a selection never starts or ends mid-word.
      const inWord = (c: string | undefined) => !!c && /[\p{L}\p{N}'’]/u.test(c);
      while (a > 0 && inWord(pageText[a - 1]) && inWord(pageText[a])) a--;
      while (b < pageText.length && inWord(pageText[b - 1]) && inWord(pageText[b])) b++;
      setSelection({ start: a, end: b, text: pageText.slice(a, b).replace(/\s*\n+\s*/g, " ") });
    }
    function onChange() {
      clearTimeout(timer);
      timer = setTimeout(read, 250);
    }
    document.addEventListener("selectionchange", onChange);
    return () => {
      clearTimeout(timer);
      document.removeEventListener("selectionchange", onChange);
    };
  }, [pageText]);

  async function addHighlight(color: HighlightColor) {
    if (!selection) return;
    const sel = selection;
    window.getSelection()?.removeAllRanges();
    setSelection(null);

    if (sel.highlight) {
      // Change the colour of an existing highlight.
      const prev = highlights;
      setHighlights((hs) => hs.map((h) => (h.id === sel.highlight!.id ? { ...h, color } : h)));
      const { error } = await supabase.from("highlights").update({ color }).eq("id", sel.highlight.id);
      if (error) {
        setHighlights(prev);
        flash("Couldn't change that highlight. Please try again.");
      }
      return;
    }

    const temp: Highlight = {
      id: `temp-${crypto.randomUUID()}`,
      book_id: book.id,
      page,
      start_offset: sel.start,
      end_offset: sel.end,
      text: sel.text,
      color,
      created_at: new Date().toISOString(),
    };
    setHighlights((hs) => [...hs, temp]);
    const { data, error } = await supabase
      .from("highlights")
      .insert({
        book_id: book.id,
        page,
        start_offset: sel.start,
        end_offset: sel.end,
        text: sel.text,
        color,
      })
      .select()
      .single();
    if (error || !data) {
      setHighlights((hs) => hs.filter((h) => h.id !== temp.id));
      flash("Couldn't save that highlight. Please try again.");
      return;
    }
    setHighlights((hs) => hs.map((h) => (h.id === temp.id ? (data as Highlight) : h)));
  }

  async function removeHighlight(h: Highlight) {
    setSelection(null);
    const prev = highlights;
    setHighlights((hs) => hs.filter((x) => x.id !== h.id));
    const { error } = await supabase.from("highlights").delete().eq("id", h.id);
    if (error) {
      setHighlights(prev);
      flash("Couldn't remove that highlight. Please try again.");
    }
  }

  // ---- Meanings, fact checks and context ----
  function around(start: number, end: number, reach: number) {
    return pageText.slice(Math.max(0, start - reach), Math.min(pageText.length, end + reach)).replace(/\s*\n+\s*/g, " ");
  }

  function sentenceAt(start: number, end: number) {
    const r = sentenceRange(pageText, start, end);
    return pageText.slice(r.start, r.end).replace(/\s*\n+\s*/g, " ").trim().slice(0, 600);
  }

  // ---- Tap a sentence: underline it and offer what can be done with it ----
  function onTextClick(e: React.MouseEvent) {
    if (window.getSelection()?.isCollapsed === false) return;
    if ((e.target as HTMLElement).closest("button, a, input, textarea, [data-hid], [role=dialog], header, nav")) return;
    const hit = textRef.current ? offsetAtPoint(e.clientX, e.clientY, textRef.current) : null;
    if (hit == null || !pageText.trim()) {
      if (selection?.tapped) setSelection(null);
      return;
    }
    const r = sentenceRange(pageText, hit, hit);
    if (r.end <= r.start) return;
    if (selection?.tapped && selection.start === r.start && selection.end === r.end) {
      setSelection(null);
      return;
    }
    setSelection({ ...r, text: pageText.slice(r.start, r.end).replace(/\s*\n+\s*/g, " "), tapped: true });
  }

  // ---- Notes, saved passages, words and fact checks ----
  async function save(item: NewSavedItem, done: string) {
    const res = await saveItem(supabase, { book_id: book.id, page, ...item });
    flash(res.error ?? done);
    return !res.error;
  }

  async function saveSelection() {
    if (!selection) return;
    const sel = selection;
    clearSelection();
    await save({ kind: "passage", start_offset: sel.start, quote: sel.text }, "Saved to your profile");
  }

  async function saveNote(note: string) {
    if (!selection) return false;
    const sel = selection;
    const ok = await save({ kind: "note", start_offset: sel.start, quote: sel.text, note }, "Note saved");
    if (ok) clearSelection();
    return ok;
  }

  async function share(text: string) {
    const quote = `“${text}”\n\n${book.title}, page ${page}`;
    clearSelection();
    try {
      await navigator.share({ text: quote });
    } catch (err) {
      if ((err as Error).name !== "AbortError") copy(quote);
    }
  }

  function clearSelection() {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
  }

  function openInsight(kind: InsightRequest["kind"], sel: { start: number; end: number; text: string }) {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
    if (kind === "define") setInsight({ kind, word: sel.text, sentence: sentenceAt(sel.start, sel.end) });
    else setInsight({ kind, text: sel.text, surrounding: around(sel.start, sel.end, 700) });
  }

  // ---- Touch: press and hold a word for its meaning, swipe to turn pages ----
  const touch = useRef<{ x: number; y: number; t: number; timer?: ReturnType<typeof setTimeout>; held?: boolean } | null>(
    null,
  );

  function onTouchStart(e: React.TouchEvent) {
    if (e.touches.length !== 1) {
      touch.current = null;
      return;
    }
    const { clientX: x, clientY: y } = e.touches[0];
    const state: NonNullable<typeof touch.current> = { x, y, t: Date.now() };
    state.timer = setTimeout(() => {
      const hit = wordAtPoint(x, y);
      if (!hit) return;
      state.held = true;
      navigator.vibrate?.(10);
      openInsight("define", hit);
    }, 550);
    touch.current = state;
  }

  function onTouchMove(e: React.TouchEvent) {
    const t = touch.current;
    if (!t) return;
    const dx = e.touches[0].clientX - t.x;
    const dy = e.touches[0].clientY - t.y;
    if (Math.hypot(dx, dy) > 10) clearTimeout(t.timer);
  }

  function onTouchEnd(e: React.TouchEvent) {
    const t = touch.current;
    touch.current = null;
    if (!t) return;
    clearTimeout(t.timer);
    if (t.held) {
      // Keep the browser from also selecting the word we just looked up.
      e.preventDefault();
      setTimeout(() => window.getSelection()?.removeAllRanges(), 50);
      return;
    }
    const end = e.changedTouches[0];
    const dx = end.clientX - t.x;
    const dy = end.clientY - t.y;
    const quick = Date.now() - t.t < 700;
    const selecting = window.getSelection()?.isCollapsed === false;
    if (quick && !selecting && Math.abs(dx) > 70 && Math.abs(dx) > Math.abs(dy) * 2) {
      goTo(dx < 0 ? page + 1 : page - 1);
    }
  }

  function tapHighlight(h: Highlight) {
    if (window.getSelection()?.isCollapsed !== false)
      setSelection({ start: h.start_offset, end: h.end_offset, text: h.text, highlight: h });
  }

  async function copy(text: string) {
    window.getSelection()?.removeAllRanges();
    setSelection(null);
    try {
      await navigator.clipboard.writeText(text);
      flash("Copied");
    } catch {
      flash("Couldn't copy on this device.");
    }
  }

  function flash(message: string) {
    setNotice(message);
    setTimeout(() => setNotice(null), 2200);
  }

  // ---- What to show ----
  const pageHighlights = useMemo(
    () => resolveHighlights(highlights.filter((h) => h.page === page), pageText),
    [highlights, page, pageText],
  );
  const currentChapter = [...chapters].reverse().find((c) => c.page <= page);
  const fontSize = TEXT_SIZES[settings.size] ?? 20;
  const progress = numPages ? (page / numPages) * 100 : 0;

  return (
    <div
      className="reader min-h-dvh bg-paper text-ink"
      data-theme={settings.theme}
      onClick={onTextClick}
      style={{ colorScheme: settings.theme === "dark" ? "dark" : settings.theme === "auto" ? "light dark" : "light" }}
    >
      {/* Top bar */}
      <header
        className={`fixed inset-x-0 top-0 z-30 border-b border-line bg-paper/95 backdrop-blur transition-transform duration-200 ${
          chromeVisible ? "" : "-translate-y-full"
        }`}
      >
        <div className="mx-auto flex h-14 max-w-3xl items-center gap-1 px-2 sm:px-4">
          <Link href="/library" className="icon-btn" aria-label="Back to library">
            <Icon name="back" />
          </Link>
          <button
            type="button"
            onClick={() => setPanel("contents")}
            className="mx-1 flex min-w-0 flex-1 flex-col items-center rounded-lg px-2 py-1 hover:bg-paper-raised"
          >
            <span className="w-full truncate text-center text-sm font-semibold">{book.title}</span>
            <span className="flex items-center gap-1 text-xs text-ink-soft">
              <span className="max-w-[14rem] truncate">
                {currentChapter ? currentChapter.title : numPages ? `Page ${page} of ${numPages}` : "Opening…"}
              </span>
              <Icon name="chevron-down" size={12} />
            </span>
          </button>
          <button type="button" className="icon-btn" onClick={() => setPanel("highlights")} aria-label="Your highlights">
            <Icon name="highlighter" />
          </button>
          <button type="button" className="icon-btn" onClick={() => setPanel("settings")} aria-label="Reading settings">
            <span className="font-display text-lg leading-none font-semibold">Aa</span>
          </button>
        </div>
        <div className="h-0.5 bg-line">
          <div className="h-full bg-accent transition-[width]" style={{ width: `${progress}%` }} />
        </div>
      </header>

      {/* The page */}
      <main
        className={`mx-auto pt-20 pb-40 ${pageLayout ? "max-w-[56rem] px-2 sm:px-6" : "max-w-[40rem] px-5 pt-24 sm:px-8"}`}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        {loadError ? (
          <p className="mt-16 text-center text-ink-soft">
            This book couldn&apos;t be opened. Please go back and try again.
          </p>
        ) : !doc || (!pageLayout && !paragraphs) ? (
          <PageSkeleton progress={loadProgress} />
        ) : (
          <>
            <p className={`text-xs font-semibold tracking-[0.18em] text-ink-soft uppercase ${pageLayout ? "mb-3 px-2" : "mb-6"}`}>
              Page {page}
              {currentChapter && currentChapter.page === page ? ` · ${currentChapter.title}` : ""}
            </p>
            {pageLayout ? (
              <PageView
                doc={doc}
                page={page}
                theme={settings.theme}
                highlights={pageHighlights}
                onText={onPageText}
                onHighlightTap={tapHighlight}
                textRef={textRef}
                focus={selection?.tapped ? selection : null}
              />
            ) : !paragraphs || paragraphs.length === 0 ? (
              <div>
                <p className="mb-4 text-sm text-ink-soft">
                  This page has no text to select. It may be a picture or a scanned page, so it&apos;s shown as
                  it appears in the PDF.
                </p>
                <PageImage doc={doc} page={page} />
              </div>
            ) : (
              <div className="relative">
                <div
                  ref={textRef}
                  className={`reader-text ${settings.font === "serif" ? "font-reading" : "font-sans"}`}
                  style={{ fontSize, lineHeight: 1.75 }}
                >
                  <PageText paragraphs={paragraphs} highlights={pageHighlights} onHighlightTap={tapHighlight} />
                </div>
                {selection?.tapped && <FocusUnderline root={textRef} start={selection.start} end={selection.end} />}
              </div>
            )}

            {page < numPages ? (
              <button
                type="button"
                onClick={() => goTo(page + 1)}
                className="mt-14 flex w-full items-center justify-center gap-2 rounded-2xl border border-line py-4 font-medium hover:bg-paper-raised"
              >
                Next page <Icon name="next" size={18} />
              </button>
            ) : numPages > 0 ? (
              <p className="mt-14 text-center font-display text-lg text-ink-soft">The end</p>
            ) : null}
          </>
        )}
      </main>

      {/* Bottom page controls */}
      <nav
        className={`fixed inset-x-0 bottom-0 z-30 flex justify-center pb-[max(1rem,env(safe-area-inset-bottom))] transition-transform duration-200 ${
          chromeVisible && !selection ? "" : "translate-y-[150%]"
        }`}
        aria-label="Page controls"
      >
        <div className="flex items-center gap-1 rounded-full border border-line bg-paper-raised/95 p-1 shadow-lg backdrop-blur">
          <button
            type="button"
            className="icon-btn"
            onClick={() => goTo(page - 1)}
            disabled={page <= 1}
            aria-label="Previous page"
          >
            <Icon name="prev" />
          </button>
          <button
            type="button"
            onClick={() => setPanel("contents")}
            className="min-w-24 rounded-full px-3 py-2 text-sm font-medium tabular-nums hover:bg-paper"
          >
            {numPages ? `${page} / ${numPages}` : "…"}
          </button>
          <button
            type="button"
            className="icon-btn"
            onClick={() => goTo(page + 1)}
            disabled={!numPages || page >= numPages}
            aria-label="Next page"
          >
            <Icon name="next" />
          </button>
        </div>
      </nav>

      {selection && (
        <SelectionBar
          selection={selection}
          onColor={addHighlight}
          onCopy={() => copy(selection.text)}
          onShare={typeof navigator !== "undefined" && "share" in navigator ? () => share(selection.text) : undefined}
          onSave={saveSelection}
          onNote={saveNote}
          onRemove={selection.highlight ? () => removeHighlight(selection.highlight!) : undefined}
          onInsight={(kind) => openInsight(kind, selection)}
          onClose={clearSelection}
        />
      )}

      <InsightSheet
        request={insight}
        bookTitle={book.title}
        onClose={() => setInsight(null)}
        onSave={(req, data) =>
          req.kind === "define"
            ? save({ kind: "word", quote: req.word, note: req.sentence, data }, "Word saved")
            : req.kind === "factcheck"
              ? save({ kind: "fact", quote: req.text, data }, "Fact check saved")
              : save({ kind: "passage", quote: req.text, data }, "Saved to your profile")
        }
      />

      {notice && (
        <div className="fixed inset-x-0 top-20 z-50 flex justify-center px-4" role="status">
          <span className="rounded-full bg-ink px-4 py-2 text-sm text-paper shadow-lg">{notice}</span>
        </div>
      )}

      <Sheet open={panel === "contents"} title="Contents" onClose={() => setPanel(null)}>
        <ContentsPanel
          chapters={chapters}
          page={page}
          numPages={numPages}
          onGo={(n) => {
            setPanel(null);
            goTo(n);
          }}
        />
      </Sheet>
      <Sheet open={panel === "settings"} title="Reading settings" onClose={() => setPanel(null)}>
        <SettingsPanel settings={settings} onChange={updateSettings} />
      </Sheet>
      <Sheet open={panel === "highlights"} title="Your highlights" onClose={() => setPanel(null)}>
        <HighlightsPanel
          highlights={highlights}
          onGo={(h) => {
            setPanel(null);
            goTo(h.page, h.id);
          }}
          onRemove={removeHighlight}
        />
      </Sheet>
    </div>
  );
}

// ---- Page text with highlights ----
function PageText({
  paragraphs,
  highlights,
  onHighlightTap,
}: {
  paragraphs: string[];
  highlights: Highlight[];
  onHighlightTap: (h: Highlight) => void;
}) {
  const starts = paragraphStarts(paragraphs);
  return (
    <>
      {paragraphs.map((text, i) => (
        <p key={i} className="mb-[1.1em]">
          {segmentParagraph(text, starts[i], highlights).map((seg) =>
            seg.highlight ? (
              <mark
                key={seg.start}
                data-s={seg.start}
                data-hid={seg.highlight.id}
                className={`hl hl-${seg.highlight.color} text-inherit`}
                onClick={(e) => {
                  e.stopPropagation();
                  onHighlightTap(seg.highlight!);
                }}
              >
                {seg.text}
              </mark>
            ) : (
              <span key={seg.start} data-s={seg.start}>
                {seg.text}
              </span>
            ),
          )}
        </p>
      ))}
    </>
  );
}

// Works out a character position on the page from a point in the selection.
function offsetAt(node: Node, offset: number, edge: "start" | "end"): number | null {
  if (node.nodeType === Node.TEXT_NODE) {
    const holder = node.parentElement?.closest<HTMLElement>("[data-s]");
    return holder ? Number(holder.dataset.s) + offset : null;
  }
  const el = node as Element;
  const pieces = (n: Element) => Array.from(n.querySelectorAll<HTMLElement>("[data-s]"));
  if (edge === "start") {
    const child = el.childNodes[offset];
    const first =
      child instanceof HTMLElement
        ? (child.matches("[data-s]") ? child : pieces(child)[0])
        : pieces(el).find((p) => (child ? child.compareDocumentPosition(p) & Node.DOCUMENT_POSITION_FOLLOWING : false));
    return first ? Number(first.dataset.s) : null;
  }
  const before = Array.from(el.childNodes).slice(0, offset);
  for (let i = before.length - 1; i >= 0; i--) {
    const c = before[i];
    if (!(c instanceof HTMLElement)) continue;
    const last = c.matches("[data-s]") ? c : pieces(c).at(-1);
    if (last) return Number(last.dataset.s) + (last.textContent?.length ?? 0);
  }
  return null;
}

// Finds the sentence around a position in the page's text.
function sentenceRange(text: string, start: number, end: number) {
  const LIMIT = 500;
  let a = start;
  let b = end;
  // Back to just after the previous sentence's end (or a paragraph break).
  while (a > 0 && start - a < LIMIT) {
    const before = text.slice(Math.max(0, a - 3), a);
    if (/[.!?]["'”’)\]]*\s$/.test(before) || /\n\n$/.test(before)) break;
    a--;
  }
  // Forward to the end of this sentence, closing quotes included.
  while (b < text.length && b - end < LIMIT) {
    if (b > start && /[.!?]/.test(text[b - 1] ?? "") && (b >= text.length || /\s/.test(text[b]))) break;
    if (text.slice(b, b + 2) === "\n\n") break;
    b++;
  }
  while (b < text.length && /["'”’)\]]/.test(text[b])) b++;
  while (a < b && /\s/.test(text[a])) a++;
  while (b > a && /\s/.test(text[b - 1])) b--;
  return { start: a, end: b };
}

// The text node and offset under a point on screen.
function caretAt(x: number, y: number): { node: Node; offset: number } | null {
  type CaretDoc = Document & {
    caretPositionFromPoint?: (x: number, y: number) => { offsetNode: Node; offset: number } | null;
    caretRangeFromPoint?: (x: number, y: number) => Range | null;
  };
  const d = document as CaretDoc;
  let node: Node | null = null;
  let offset = 0;
  if (d.caretPositionFromPoint) {
    const pos = d.caretPositionFromPoint(x, y);
    if (pos) ({ offsetNode: node, offset } = pos);
  } else if (d.caretRangeFromPoint) {
    const r = d.caretRangeFromPoint(x, y);
    if (r) ({ startContainer: node, startOffset: offset } = r);
  }
  if (!node || node.nodeType !== Node.TEXT_NODE) return null;
  return { node, offset };
}

// The character position on the page under a point, if it's on the page's text.
function offsetAtPoint(x: number, y: number, root: HTMLElement): number | null {
  const caret = caretAt(x, y);
  const holder = caret?.node.parentElement?.closest<HTMLElement>("[data-s]");
  if (!caret || !holder || !root.contains(holder)) return null;
  // Taps past the end of a line land on its last character: only count taps on the text itself.
  const range = document.createRange();
  range.selectNodeContents(caret.node);
  const onText = Array.from(range.getClientRects()).some(
    (r) => x >= r.left - 4 && x <= r.right + 4 && y >= r.top - 4 && y <= r.bottom + 4,
  );
  return onText ? Number(holder.dataset.s) + Math.min(caret.offset, (caret.node.textContent?.length ?? 1) - 1) : null;
}

// Finds the word under a tap, as a character range on the page.
function wordAtPoint(x: number, y: number): { start: number; end: number; text: string } | null {
  const caret = caretAt(x, y);
  if (!caret) return null;
  const { node, offset } = caret;
  const holder = node.parentElement?.closest<HTMLElement>("[data-s]");
  const text = node.textContent ?? "";
  if (!holder) return null;
  const isWordChar = (c: string | undefined) => !!c && /[\p{L}\p{N}'’-]/u.test(c);
  let a = offset;
  let b = offset;
  while (a > 0 && isWordChar(text[a - 1])) a--;
  while (b < text.length && isWordChar(text[b])) b++;
  // Trim apostrophes and dashes from the ends.
  while (a < b && /['’-]/.test(text[a])) a++;
  while (b > a && /['’-]/.test(text[b - 1])) b--;
  if (b <= a) return null;
  const word = text.slice(a, b);
  if (!isShort(word) || !/\p{L}/u.test(word)) return null;
  const base = Number(holder.dataset.s);
  return { start: base + a, end: base + b, text: word };
}

function PageSkeleton({ progress = 0 }: { progress?: number }) {
  return (
    <div className="animate-pulse" aria-label="Loading page">
      {progress > 0 && progress < 1 && (
        <p className="mb-4 text-sm text-ink-soft tabular-nums">Opening book… {Math.round(progress * 100)}%</p>
      )}
      <div className="mb-8 h-3 w-24 rounded bg-line" />
      {[92, 100, 96, 88, 100, 70, 0, 100, 94, 98, 60].map((w, i) =>
        w ? <div key={i} className="mb-4 h-4 rounded bg-line" style={{ width: `${w}%` }} /> : <div key={i} className="h-6" />,
      )}
    </div>
  );
}
