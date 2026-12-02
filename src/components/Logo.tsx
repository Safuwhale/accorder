import Link from "next/link";

export function Logo({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} className="inline-flex items-center gap-2" aria-label="Accorder home">
      <svg width="28" height="28" viewBox="0 0 28 28" aria-hidden="true">
        <rect x="2" y="4" width="11" height="20" rx="2" className="fill-accent" />
        <rect x="15" y="4" width="11" height="20" rx="2" className="fill-accent" opacity="0.55" />
        <rect x="4.5" y="15" width="19" height="3.5" rx="1" className="fill-highlight" />
      </svg>
      <span className="font-display text-xl font-semibold tracking-tight">Accorder</span>
    </Link>
  );
}
