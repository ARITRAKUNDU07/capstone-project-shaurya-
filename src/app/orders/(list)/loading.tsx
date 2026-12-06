export default function OrdersLoading() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading orders">
      <div className="h-9 w-44 animate-pulse rounded bg-card" />
      <div className="mt-6 space-y-4">
        {Array.from({ length: 3 }).map((_, i) => (
          <div key={i} className="h-32 animate-pulse rounded-2xl border border-line bg-card" />
        ))}
      </div>
    </main>
  );
}
