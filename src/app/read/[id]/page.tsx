import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Highlight } from "@/lib/highlights";
import { ReaderClient } from "./ReaderClient";

export const metadata: Metadata = { title: "Reading · Accorder" };

export default async function ReadPage(props: PageProps<"/read/[id]">) {
  const { id } = await props.params;
  const supabase = await createClient();

  const { data: book } = await supabase
    .from("books")
    .select("id, title, file_path, last_page")
    .eq("id", id)
    .maybeSingle();
  if (!book) notFound();

  const [{ data: signed }, { data: highlights }] = await Promise.all([
    supabase.storage.from("books").createSignedUrl(book.file_path, 60 * 60 * 6),
    supabase
      .from("highlights")
      .select("id, book_id, page, start_offset, end_offset, text, color, created_at")
      .eq("book_id", book.id),
  ]);

  if (!signed?.signedUrl) {
    return <p className="p-8 text-center text-ink-soft">This book couldn&apos;t be opened. Please try again.</p>;
  }

  return (
    <ReaderClient
      book={{ id: book.id, title: book.title, last_page: book.last_page }}
      url={signed.signedUrl}
      initialHighlights={(highlights ?? []) as Highlight[]}
    />
  );
}
