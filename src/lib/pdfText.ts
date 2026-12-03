// Turns the scattered text pieces PDF.js gives us into readable paragraphs.

export type RawItem = { str: string; x: number; y: number; h: number; hasEOL?: boolean };

type Line = { text: string; x: number; y: number; h: number };

const median = (nums: number[]) => {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

function groupLines(items: RawItem[]): Line[] {
  const lines: Line[] = [];
  let cur: Line | null = null;
  for (const it of items) {
    if (!it.str && !it.hasEOL) continue;
    const sameLine = cur && Math.abs(it.y - cur.y) < Math.max(2, (it.h || cur.h) * 0.5);
    if (!cur || !sameLine) {
      if (cur && cur.text.trim()) lines.push(cur);
      cur = { text: it.str, x: it.x, y: it.y, h: it.h };
    } else {
      // Add a space between pieces unless one is already there.
      const needsSpace = cur.text && it.str && !/\s$/.test(cur.text) && !/^\s/.test(it.str);
      cur.text += (needsSpace ? " " : "") + it.str;
      cur.h = Math.max(cur.h, it.h);
      cur.x = Math.min(cur.x, it.x);
    }
    if (it.hasEOL && cur) {
      if (cur.text.trim()) lines.push(cur);
      cur = null;
    }
  }
  if (cur && cur.text.trim()) lines.push(cur);
  return lines;
}

// Drops lines that are just a page number.
const isPageNumber = (t: string) => /^\s*(page\s*)?\d{1,4}\s*$/i.test(t);

export function toParagraphs(items: RawItem[]): string[] {
  const lines = groupLines(items).filter((l) => !isPageNumber(l.text));
  if (!lines.length) return [];

  const gaps: number[] = [];
  for (let i = 1; i < lines.length; i++) {
    const g = lines[i - 1].y - lines[i].y;
    if (g > 0) gaps.push(g);
  }
  const typicalGap = median(gaps) || median(lines.map((l) => l.h)) * 1.2 || 12;
  const leftEdge = median(lines.map((l) => l.x));
  const typicalH = median(lines.map((l) => l.h)) || 10;

  const paragraphs: string[] = [];
  let para = "";
  lines.forEach((line, i) => {
    const text = line.text.replace(/\s+/g, " ").trim();
    if (i > 0) {
      const prev = lines[i - 1];
      const gap = prev.y - line.y;
      const bigGap = gap > typicalGap * 1.45 || gap < 0;
      const indented = line.x - leftEdge > typicalH * 1.2;
      const prevEndsSentence = /[.!?:"”’)]$/.test(prev.text.trim());
      const headingSize = Math.abs(line.h - prev.h) > typicalH * 0.25;
      if (bigGap || headingSize || (indented && prevEndsSentence)) {
        if (para) paragraphs.push(para);
        para = "";
      }
    }
    if (!para) para = text;
    else if (/[A-Za-z]-$/.test(para) && /^[a-z]/.test(text)) para = para.slice(0, -1) + text; // re-join hyphenated words
    else para += " " + text;
  });
  if (para) paragraphs.push(para);
  return paragraphs;
}
