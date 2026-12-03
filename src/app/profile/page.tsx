import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadCollection } from "@/lib/collection";
import { AppHeader } from "@/components/AppHeader";
import { SetupNotice } from "@/components/SetupNotice";
import { ProfileClient } from "./ProfileClient";

export const metadata: Metadata = { title: "Profile · Accorder" };

export default async function ProfilePage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const [{ items, missing }, { count: books }] = await Promise.all([
    loadCollection(supabase),
    supabase.from("books").select("id", { count: "exact", head: true }),
  ]);
  const reviewed = items.filter((i) => i.state).length;
  const stats = [
    ["Books", books ?? 0],
    ["Highlights", items.filter((i) => i.type === "highlight").length],
    ["Words", items.filter((i) => i.type === "word").length],
    ["Reviewed", reviewed],
  ] as const;

  return (
    <div className="reader flex flex-1 flex-col" data-theme="auto">
      <AppHeader active="/profile" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-center gap-4">
          <div className="grid h-14 w-14 place-items-center rounded-full bg-accent font-display text-2xl font-semibold text-accent-ink">
            {(auth.user.email ?? "?").charAt(0).toUpperCase()}
          </div>
          <div className="min-w-0 flex-1">
            <h1 className="font-display text-3xl font-semibold tracking-tight">
              Your profile
            </h1>
            <p className="truncate text-ink-soft">{auth.user.email}</p>
          </div>
          <Link
            href="/review"
            className="rounded-full bg-accent px-5 py-2.5 font-medium text-accent-ink"
          >
            Today&apos;s review
          </Link>
        </div>
        <dl className="mt-6 grid grid-cols-4 gap-2">
          {stats.map(([label, n]) => (
            <div
              key={label}
              className="rounded-2xl bg-paper-raised p-3 text-center ring-1 ring-line"
            >
              <dd className="font-display text-2xl font-semibold tabular-nums">
                {n}
              </dd>
              <dt className="text-xs text-ink-soft">{label}</dt>
            </div>
          ))}
        </dl>
        <SetupNotice missing={missing} />
        <ProfileClient initialItems={items} />
      </main>
    </div>
  );
}
