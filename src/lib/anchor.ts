// Finds where a saved highlight sits in a page's text. Highlights store their exact
// text, so they can be found again in either layout (original page or reading mode),
// even though the two lay out the same words slightly differently.

import type { Highlight } from "./highlights";

// Collapses whitespace and re-joins words split by a hyphen at a line end,
// keeping a map from each normalised character back to the original position.
function normalise(text: string) {
  let out = "";
  const map: number[] = [];
  let lastSpace = true;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c === "-" && /\s/.test(text[i + 1] ?? "") && /\p{L}/u.test(text[i - 1] ?? "")) {
      // "infor-\nmation" → "information"
      let j = i + 1;
      while (j < text.length && /\s/.test(text[j])) j++;
      if (/\p{Ll}/u.test(text[j] ?? "")) {
        i = j - 1;
        continue;
      }
    }
    if (/\s/.test(c)) {
      if (lastSpace) continue;
      out += " ";
      map.push(i);
      lastSpace = true;
    } else {
      out += c.toLowerCase();
      map.push(i);
      lastSpace = false;
    }
  }
  return { out, map };
}

export function resolveHighlights(highlights: Highlight[], pageText: string): Highlight[] {
  if (!pageText || !highlights.length) return [];
  const page = normalise(pageText);
  const resolved: Highlight[] = [];
  for (const h of highlights) {
    const needle = normalise(h.text).out.trim();
    if (!needle) continue;
    // Several matches: take the one closest to where it was saved.
    let best = -1;
    let bestDistance = Infinity;
    for (let at = page.out.indexOf(needle); at !== -1; at = page.out.indexOf(needle, at + 1)) {
      const distance = Math.abs((page.map[at] ?? 0) - h.start_offset);
      if (distance < bestDistance) {
        best = at;
        bestDistance = distance;
      }
    }
    if (best === -1) continue;
    const start = page.map[best];
    const end = (page.map[best + needle.length - 1] ?? start) + 1;
    resolved.push({ ...h, start_offset: start, end_offset: end });
  }
  return resolved;
}
