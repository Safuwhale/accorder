import type { SupabaseClient } from "@supabase/supabase-js";

export type SavedKind = "note" | "passage" | "word" | "fact";

export type SavedItem = {
  id: string;
  book_id: string | null;
  kind: SavedKind;
  page: number | null;
  start_offset: number | null;
  quote: string | null;
  note: string | null;
  data: unknown;
  created_at: string;
  updated_at: string;
};

export type NewSavedItem = Pick<SavedItem, "kind"> & Partial<Omit<SavedItem, "id" | "kind" | "created_at" | "updated_at">>;

// Saves a note, passage, word or fact check. Returns a message a reader can act on if it fails.
export async function saveItem(supabase: SupabaseClient, item: NewSavedItem) {
  const { data, error } = await supabase.from("saved_items").insert(item).select().single();
  if (error) {
    console.error("Accorder save failed:", error);
    const m = error.message.toLowerCase();
    if (m.includes("saved_items") && (m.includes("does not exist") || m.includes("schema cache")))
      return { error: "Saving needs one more setup step: run supabase/004_shelf_and_saved.sql in Supabase." };
    if (m.includes("permission denied")) return { error: "Saving isn't allowed yet: run supabase/004_shelf_and_saved.sql in Supabase." };
    return { error: `Couldn't save that (${error.message}).` };
  }
  return { item: data as SavedItem };
}
