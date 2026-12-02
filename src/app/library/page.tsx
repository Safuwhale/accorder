import { redirect } from "next/navigation";
import { Logo } from "@/components/Logo";
import { createClient } from "@/lib/supabase/server";
import type { Book } from "@/lib/books";
import { signOut } from "../login/actions";
import { BookCard } from "./BookCard";
import { UploadButton } from "./UploadButton";

export default async function LibraryPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");

  const { data } = await supabase
    .from("books")
    .select("id, title, file_path, size_bytes, last_page, created_at")
    .order("created_at", { ascending: false });
  const books = (data ?? []) as Book[];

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
                <h1 className="font-display text-3xl font-semibold tracking-tight">Your library</h1>
                <p className="mt-1 text-ink-soft">
                  {books.length} {books.length === 1 ? "book" : "books"}
                </p>
              </div>
              <UploadButton userId={auth.user.id} />
            </div>
            <ul className="mt-6 grid grid-cols-2 gap-x-5 gap-y-8 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5">
              {books.map((book) => (
                <BookCard key={book.id} book={book} />
              ))}
            </ul>
          </>
        )}
      </main>
    </div>
  );
}
