export default function CartLoading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading cart">
      <div className="h-9 w-56 animate-pulse rounded bg-card" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-4 lg:col-span-8">
          <div className="h-32 animate-pulse rounded-2xl border border-line bg-card" />
          <div className="h-32 animate-pulse rounded-2xl border border-line bg-card" />
        </div>
        <div className="h-72 animate-pulse rounded-3xl border border-line bg-card lg:col-span-4" />
      </div>
    </main>
  );
}
