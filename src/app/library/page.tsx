import { redirect } from "next/navigation";
import { AppHeader } from "@/components/AppHeader";
import { loadCollection } from "@/lib/collection";
import { createClient } from "@/lib/supabase/server";
import type { Book } from "@/lib/books";
import { Shelf, type ShelfBook } from "./Shelf";
import { UploadButton } from "./UploadButton";
import { TodayCard } from "./TodayCard";

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // "*" keeps working before supabase/004 adds the cover and page-count columns.
  const [{ data }, collection] = await Promise.all([
    supabase.from("books").select("*").order("created_at", { ascending: false }),
    loadCollection(supabase),
  ]);
  const rows = (data ?? []) as Book[];

  // Covers live in private storage, so each one gets a short-lived link.
  const coverPaths = rows.map((b) => b.cover_path).filter((p): p is string => Boolean(p));
  const covers = new Map<string, string>();
  if (coverPaths.length) {
    const { data: signed } = await supabase.storage.from("books").createSignedUrls(coverPaths, 60 * 60 * 6);
    for (const s of signed ?? []) if (s.path && s.signedUrl) covers.set(s.path, s.signedUrl);
  }
  const books: ShelfBook[] = rows.map((b) => ({ ...b, coverUrl: b.cover_path ? (covers.get(b.cover_path) ?? null) : null }));

  return (
    <div className="reader flex flex-1 flex-col" data-theme="auto">
      <AppHeader active="/library" />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        {books.length === 0 ? (
          <div className="mx-auto mt-16 flex max-w-md flex-col items-center text-center">
            <h1 className="font-display text-3xl font-semibold tracking-tight">Your library is empty</h1>
            <p className="mt-2 mb-8 text-ink-soft">
              Add a PDF to start reading. It&apos;s saved to your account, so it&apos;s there on any device.
            </p>
            <UploadButton userId={auth.user.id} variant="large" />
          </div>
        ) : (
          <>
            <TodayCard items={collection.items} userId={auth.user.id} />
            <div className="flex items-start justify-between gap-4">
              <div>
                <h1 className="font-display text-3xl font-semibold tracking-tight">Your bookshelf</h1>
                <p className="mt-1 text-ink-soft">
                  {books.length} {books.length === 1 ? "book" : "books"}
                </p>
              </div>
              <UploadButton userId={auth.user.id} />
            </div>
            <Shelf books={books} />
          </>
        )}
      </main>
    </div>
  );
}
