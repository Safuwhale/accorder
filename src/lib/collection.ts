import type { SupabaseClient } from "@supabase/supabase-js";
import type { HighlightColor } from "./highlights";
import type { SavedKind } from "./saved";
import type { ReviewState, Reviewable } from "./review";

// Everything a reader has kept, as one list: highlights plus saved notes, passages, words and facts.
export type CollectionItem = Reviewable & {
  type: "highlight" | SavedKind;
  quote: string;
  note: string | null;
  data: unknown;
  color: HighlightColor | null;
  book_id: string | null;
  book_title: string | null;
  page: number | null;
};

export async function loadCollection(supabase: SupabaseClient) {
  const [books, highlights, saved, reviews] = await Promise.all([
    supabase.from("books").select("id, title"),
    supabase.from("highlights").select("id, book_id, page, text, color, created_at"),
    supabase.from("saved_items").select("id, book_id, kind, page, quote, note, data, created_at"),
    supabase.from("reviews").select("*"),
  ]);
  const titles = new Map((books.data ?? []).map((b) => [b.id as string, b.title as string]));
  const states = new Map(
    ((reviews.data ?? []) as ReviewState[]).map((r) => [`${r.item_kind}:${r.item_id}`, r] as const),
  );

  const items: CollectionItem[] = [
    ...(highlights.data ?? []).map((h) => ({
      kind: "highlight" as const,
      id: h.id as string,
      created_at: h.created_at as string,
      type: "highlight" as const,
      quote: h.text as string,
      note: null,
      data: null,
      color: h.color as HighlightColor,
      book_id: h.book_id as string,
      book_title: titles.get(h.book_id) ?? null,
      page: h.page as number,
      state: states.get(`highlight:${h.id}`) ?? null,
    })),
    ...(saved.data ?? []).map((s) => ({
      kind: "saved" as const,
      id: s.id as string,
      created_at: s.created_at as string,
      type: s.kind as SavedKind,
      quote: (s.quote as string) ?? "",
      note: s.note as string | null,
      data: s.data,
      color: null,
      book_id: s.book_id as string | null,
      book_title: s.book_id ? (titles.get(s.book_id) ?? null) : null,
      page: s.page as number | null,
      state: states.get(`saved:${s.id}`) ?? null,
    })),
  ].sort((a, b) => b.created_at.localeCompare(a.created_at));

  return {
    items,
    // Which setup steps are still missing in Supabase (the SQL files to run).
    missing: [saved.error && "004_shelf_and_saved.sql", reviews.error && "005_reviews.sql"].filter(Boolean) as string[],
  };
}
