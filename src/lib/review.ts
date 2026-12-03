// The daily review: which saved things to show today, and when to show each one again.
//
// It's a light version of the SM-2 spaced-repetition method used by flashcard apps:
// each time you remember something, the gap before you see it again grows (1 day, 3, 7,
// 16, ...); when you forget, it comes back tomorrow. New things are brought in a few at a
// time, and the day's set grows slowly as your collection grows, so it stays a few minutes long.

export type ReviewKind = "highlight" | "saved";
export type Rating = "again" | "hard" | "good";

export type ReviewState = {
  item_kind: ReviewKind;
  item_id: string;
  due_on: string; // YYYY-MM-DD
  interval_days: number;
  ease: number;
  reps: number;
  lapses: number;
  last_reviewed_at: string | null;
};

export type Reviewable = { kind: ReviewKind; id: string; created_at: string; state?: ReviewState | null };

const DAY = 86400000;

export function localDay(d = new Date()) {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

export function addDays(day: string, n: number) {
  const d = new Date(`${day}T12:00:00`);
  d.setDate(d.getDate() + n);
  return localDay(d);
}

function daysBetween(a: string, b: string) {
  return Math.round((new Date(`${b}T12:00:00`).getTime() - new Date(`${a}T12:00:00`).getTime()) / DAY);
}

// How many cards to show today: a handful at first, growing slowly with the collection.
export function dailyTarget(total: number) {
  return Math.min(total, 20, Math.max(5, Math.round(4 + 2 * Math.sqrt(total))));
}

// A small seeded random number generator, so "today's" set is the same all day.
function seeded(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

function shuffle<T>(list: T[], rand: () => number) {
  const a = [...list];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Picks today's cards:
// 1. Things that are due, most overdue (for their interval) first.
// 2. A few new things, newest first, since fresh learning fades fastest.
// 3. If that's still short of the day's target, a rotating pick of everything else,
//    favouring things that were hard to remember, so there's always something to see.
export function todaysDeck<T extends Reviewable>(items: T[], today: string, seed = ""): T[] {
  const target = dailyTarget(items.length);
  const rand = seeded(`${today}:${seed}`);

  const due = items
    .filter((i) => i.state && i.state.due_on <= today)
    .sort((a, b) => overdue(b, today) - overdue(a, today));
  const fresh = items.filter((i) => !i.state).sort((a, b) => b.created_at.localeCompare(a.created_at));
  const newLimit = Math.max(2, Math.round(target * 0.4));

  const picked: T[] = [];
  const freshNow = fresh.slice(0, Math.min(newLimit, target));
  picked.push(...due.slice(0, target - freshNow.length), ...freshNow);
  // Use spare room for more new things, then for a refresher of the rest.
  for (const i of fresh.slice(freshNow.length)) if (picked.length < target) picked.push(i);
  if (picked.length < target) {
    const chosen = new Set(picked);
    const rest = items
      .filter((i) => !chosen.has(i))
      .map((i) => ({ i, w: rand() * (1 + (i.state ? (3 - i.state.ease) * 2 + i.state.lapses : 0)) }))
      .sort((a, b) => b.w - a.w)
      .map((x) => x.i);
    picked.push(...rest.slice(0, target - picked.length));
  }
  return shuffle(picked, rand);
}

function overdue(i: Reviewable, today: string) {
  const s = i.state!;
  return (daysBetween(s.due_on, today) + 1) / Math.max(1, s.interval_days);
}

// Works out the next review after the reader says how well they remembered.
export function grade(
  prev: ReviewState | null | undefined,
  item: Pick<Reviewable, "kind" | "id">,
  rating: Rating,
  today: string,
): ReviewState {
  let ease = prev?.ease ?? 2.5;
  let interval: number;
  const reps = (prev?.reps ?? 0) + 1;
  let lapses = prev?.lapses ?? 0;
  const last = prev?.interval_days ?? 0;

  if (rating === "again") {
    interval = 1;
    ease -= 0.2;
    if (prev) lapses += 1;
  } else if (!prev || last === 0) {
    interval = rating === "hard" ? 1 : 3;
    if (rating === "hard") ease -= 0.15;
  } else if (rating === "hard") {
    interval = Math.max(last + 1, Math.round(last * 1.2));
    ease -= 0.15;
  } else {
    interval = Math.max(last + 1, Math.round(last * ease));
    ease += 0.05;
  }
  ease = Math.min(3, Math.max(1.3, ease));
  interval = Math.min(interval, 365);

  return {
    item_kind: item.kind,
    item_id: item.id,
    due_on: addDays(today, interval),
    interval_days: interval,
    ease: Math.round(ease * 100) / 100,
    reps,
    lapses,
    last_reviewed_at: new Date().toISOString(),
  };
}

// Hides one telling word in a passage, so a card asks you to recall it.
export function cloze(text: string, seed: string) {
  const words = [...text.matchAll(/[\p{L}][\p{L}'’-]{4,}/gu)];
  if (text.split(/\s+/).length < 6 || words.length === 0) return null;
  const longest = [...words].sort((a, b) => b[0].length - a[0].length).slice(0, 3);
  const pick = longest[Math.floor(seeded(seed)() * longest.length)];
  const start = pick.index ?? 0;
  return { before: text.slice(0, start), word: pick[0], after: text.slice(start + pick[0].length) };
}
