"use server";

import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";

export async function deleteBook(bookId: string) {
  const supabase = await createClient();
  const { data: book } = await supabase
    .from("books")
    .select("id, file_path")
    .eq("id", bookId)
    .single();
  if (!book) return { error: "Book not found." };

  await supabase.storage.from("books").remove([book.file_path]);
  const { error } = await supabase.from("books").delete().eq("id", book.id);
  if (error) return { error: "Couldn't delete that book. Please try again." };

  revalidatePath("/library");
  return {};
}
