import Link from "next/link";
import { Logo } from "@/components/Logo";

const features = [
  {
    title: "Tap any word",
    body: "See its meaning in a small card, right where you are reading.",
  },
  {
    title: "Fact-check a sentence",
    body: "Highlight a claim and get an accuracy score with a short reason.",
  },
  {
    title: "Understand the context",
    body: "Ask what a passage means and the history or ideas behind it.",
  },
];

export default function Home() {
  return (
    <div className="flex flex-1 flex-col">
      <header className="mx-auto flex w-full max-w-5xl items-center justify-between px-4 py-5 sm:px-6">
        <Logo />
        <Link href="/login" className="text-sm font-medium text-ink-soft hover:text-ink">
          Log in
        </Link>
      </header>

      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col justify-center px-4 py-12 sm:px-6">
        <h1 className="font-display text-5xl leading-[1.05] font-semibold tracking-tight sm:text-7xl">
          Read deeper,
          <br />
          <span className="highlighter">without leaving the page.</span>
        </h1>
        <p className="mt-6 max-w-xl text-lg text-ink-soft">
          Upload a PDF and read it in a calm, focused reader. Meanings, fact
          checks and context are one tap away.
        </p>
        <div className="mt-8 flex flex-wrap gap-3">
          <Link
            href="/login?mode=signup"
            className="rounded-full bg-accent px-6 py-3 font-medium text-accent-ink hover:opacity-90"
          >
            Create your library
          </Link>
          <Link
            href="/login"
            className="rounded-full border border-line px-6 py-3 font-medium hover:bg-paper-raised"
          >
            I have an account
          </Link>
        </div>

        <ul className="mt-16 grid gap-6 sm:grid-cols-3">
          {features.map((f) => (
            <li key={f.title} className="border-t border-line pt-4">
              <h2 className="font-display text-lg font-semibold">{f.title}</h2>
              <p className="mt-1 text-ink-soft">{f.body}</p>
            </li>
          ))}
        </ul>
      </main>
    </div>
  );
}
