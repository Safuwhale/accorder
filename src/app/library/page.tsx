import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import type { Book } from "@/lib/books";
import { signOut } from "../login/actions";
import { Shelf, type ShelfBook } from "./Shelf";
import { UploadButton } from "./UploadButton";

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  // "*" keeps working before supabase/004 adds the cover and page-count columns.
  const { data } = await supabase.from("books").select("*").order("created_at", { ascending: false });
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
    <div className="flex flex-1 flex-col">
      <header className="border-b border-line">
        <div className="mx-auto flex w-full max-w-5xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
          <Logo href="/library" />
          <div className="flex items-center gap-4 text-sm">
            <span className="hidden text-ink-soft sm:inline">{auth.user.email}</span>
            <form action={signOut}>
              <button type="submit" className="font-medium text-ink-soft hover:text-ink">
                Log out
              </button>
            </form>
          </div>
        </div>
      </header>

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
