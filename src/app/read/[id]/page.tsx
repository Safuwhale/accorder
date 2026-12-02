import Link from "next/link";
import { notFound } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

// A simple placeholder reader. Step 2 replaces this with the full
// Accorder reading view (pages, text size, dark mode, highlights).
export default async function ReadPage(props: PageProps<"/read/[id]">) {
  const { id } = await props.params;
  const supabase = await createClient();

  const { data: book } = await supabase
    .from("books")
    .select("id, title, file_path")
    .eq("id", id)
    .maybeSingle();
  if (!book) notFound();

  const { data: signed } = await supabase.storage
    .from("books")
    .createSignedUrl(book.file_path, 60 * 60);

  return (
    <div className="flex h-dvh flex-col">
      <header className="flex items-center gap-3 border-b border-line px-4 py-3">
        <Link href="/library" className="text-sm font-medium text-ink-soft hover:text-ink" aria-label="Back to library">
          ← Library
        </Link>
        <h1 className="line-clamp-1 flex-1 text-center font-display font-semibold">{book.title}</h1>
        {signed?.signedUrl ? (
          <a href={signed.signedUrl} target="_blank" rel="noreferrer" className="text-sm font-medium text-accent">
            Open PDF
          </a>
        ) : (
          <span className="w-12" />
        )}
      </header>
      {signed?.signedUrl ? (
        <iframe src={signed.signedUrl} title={book.title} className="w-full flex-1 bg-paper-raised" />
      ) : (
        <p className="p-8 text-center text-ink-soft">This book couldn&apos;t be opened. Please try again.</p>
      )}
    </div>
  );
}
