export default function StorefrontLoading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10" aria-busy="true" aria-label="Loading catalogue">
      <div className="h-44 animate-pulse rounded-3xl border border-line bg-card" />
      <div className="mt-6 flex gap-2 overflow-hidden">
        {Array.from({ length: 6 }).map((_, i) => (
          <div key={i} className="h-9 w-28 shrink-0 animate-pulse rounded-full border border-line bg-card" />
        ))}
      </div>
      <div className="mt-5 h-28 animate-pulse rounded-2xl border border-line bg-card" />
      <div className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="h-80 animate-pulse rounded-2xl border border-line bg-card p-4" />
        ))}
      </div>
    </main>
  );
}
