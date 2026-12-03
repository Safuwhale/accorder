import Link from "next/link";
import { Logo } from "./Logo";
import { signOut } from "@/app/login/actions";

const LINKS = [
  { href: "/library", label: "Bookshelf" },
  { href: "/review", label: "Review" },
  { href: "/profile", label: "Profile" },
] as const;

// The top bar on the bookshelf, review and profile pages.
export function AppHeader({
  active,
}: {
  active: (typeof LINKS)[number]["href"];
}) {
  return (
    <header className="border-b border-line">
      <div className="mx-auto flex w-full max-w-5xl flex-wrap items-center justify-between gap-x-4 gap-y-2 px-4 py-3 sm:px-6">
        <Logo href="/library" />
        <nav
          className="order-last flex w-full gap-1 text-sm sm:order-none sm:w-auto"
          aria-label="Main"
        >
          {LINKS.map((l) => (
            <Link
              key={l.href}
              href={l.href}
              aria-current={active === l.href ? "page" : undefined}
              className={`rounded-full px-3.5 py-1.5 font-medium ${
                active === l.href
                  ? "bg-accent-soft text-accent"
                  : "text-ink-soft hover:text-ink"
              }`}
            >
              {l.label}
            </Link>
          ))}
        </nav>
        <form action={signOut}>
          <button
            type="submit"
            className="text-sm font-medium text-ink-soft hover:text-ink"
          >
            Log out
          </button>
        </form>
      </div>
    </header>
  );
}
