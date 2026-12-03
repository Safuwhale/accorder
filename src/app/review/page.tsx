import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import { loadCollection } from "@/lib/collection";
import { AppHeader } from "@/components/AppHeader";
import { SetupNotice } from "@/components/SetupNotice";
import { ReviewClient } from "./ReviewClient";

export const metadata: Metadata = { title: "Daily review · Accorder" };

export default async function ReviewPage() {
  const supabase = await createClient();
  const { data: auth } = await supabase.auth.getUser();
  if (!auth.user) redirect("/login");
  const { items, missing } = await loadCollection(supabase);

  return (
    <div className="reader flex flex-1 flex-col" data-theme="auto">
      <AppHeader active="/review" />
      <main className="mx-auto w-full max-w-5xl flex-1 px-4 py-8 sm:px-6">
        <h1 className="font-display text-3xl font-semibold tracking-tight">
          Daily review
        </h1>
        <p className="mt-1 text-ink-soft">
          A few things you saved, picked for today. The ones you find hard come
          back sooner.
        </p>
        <SetupNotice missing={missing} />
        <ReviewClient items={items} userId={auth.user.id} missing={missing} />
      </main>
    </div>
  );
}
