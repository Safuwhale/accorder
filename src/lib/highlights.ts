export type HighlightColor = "yellow" | "green" | "blue" | "pink";

export const HIGHLIGHT_COLORS: HighlightColor[] = ["yellow", "green", "blue", "pink"];

export type Highlight = {
  id: string;
  book_id: string;
  page: number;
  start_offset: number;
  end_offset: number;
  text: string;
  color: HighlightColor;
  created_at: string;
};

// Separator placed between paragraphs when counting character offsets on a page.
export const PARA_SEP = "\n\n";

export type Segment = { start: number; end: number; text: string; highlight?: Highlight };

// Paragraph start offsets within the page's text.
export function paragraphStarts(paragraphs: string[]) {
  const starts: number[] = [];
  let pos = 0;
  for (const p of paragraphs) {
    starts.push(pos);
    pos += p.length + PARA_SEP.length;
  }
  return starts;
}

// Splits one paragraph into plain and highlighted pieces.
// Where highlights overlap, the newest one is shown.
export function segmentParagraph(text: string, start: number, highlights: Highlight[]): Segment[] {
  const end = start + text.length;
  const relevant = highlights.filter((h) => h.start_offset < end && h.end_offset > start);
  if (!relevant.length) return [{ start, end, text }];

  const cuts = new Set<number>([start, end]);
  for (const h of relevant) {
    cuts.add(Math.max(start, h.start_offset));
    cuts.add(Math.min(end, h.end_offset));
  }
  const points = [...cuts].sort((a, b) => a - b);
  const segments: Segment[] = [];
  for (let i = 0; i < points.length - 1; i++) {
    const a = points[i];
    const b = points[i + 1];
    if (a === b) continue;
    const covering = relevant
      .filter((h) => h.start_offset <= a && h.end_offset >= b)
      .sort((x, y) => x.created_at.localeCompare(y.created_at));
    segments.push({
      start: a,
      end: b,
      text: text.slice(a - start, b - start),
      highlight: covering[covering.length - 1],
    });
  }
  return segments;
}
