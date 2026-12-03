// Shown when a Supabase setup file hasn't been run yet, so the reason something is missing is clear.
export function SetupNotice({ missing }: { missing: string[] }) {
  if (!missing.length) return null;
  return (
    <p className="mt-4 rounded-2xl bg-accent-soft p-3 text-sm">
      One more setup step: in Supabase, open SQL Editor and run{" "}
      {missing.map((m, i) => (
        <span key={m}>
          {i > 0 && " and then "}
          <code className="font-semibold">supabase/{m}</code>
        </span>
      ))}
      . Until then, saved notes, words and facts (and your review progress)
      can&apos;t be kept.
    </p>
  );
}
