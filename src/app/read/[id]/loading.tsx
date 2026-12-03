// Shown instantly while the book page loads, so tapping a book feels immediate.
export default function Loading() {
  return (
    <div className="min-h-dvh bg-paper">
      <div className="h-14 border-b border-line" />
      <div className="mx-auto max-w-[40rem] animate-pulse px-5 pt-10" aria-label="Opening book">
        <div className="mb-8 h-3 w-24 rounded bg-line" />
        {[92, 100, 96, 88, 100, 70, 0, 100, 94, 98, 60].map((w, i) =>
          w ? <div key={i} className="mb-4 h-4 rounded bg-line" style={{ width: `${w}%` }} /> : <div key={i} className="h-6" />,
        )}
      </div>
    </div>
  );
}
