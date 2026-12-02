import Link from "next/link";

export default function NotFound() {
  return (
    <main className="flex flex-1 flex-col items-center justify-center gap-4 px-4 text-center">
      <h1 className="font-display text-3xl font-semibold">Page not found</h1>
      <Link href="/library" className="font-medium text-accent">Back to your library</Link>
    </main>
  );
}
