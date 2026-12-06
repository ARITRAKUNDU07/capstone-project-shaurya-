export default function OrderDetailLoading() {
  return (
    <main className="mx-auto max-w-4xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading order details">
      <div className="h-28 animate-pulse rounded-3xl border border-line bg-card" />
      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="h-72 animate-pulse rounded-3xl border border-line bg-card lg:col-span-7" />
        <div className="space-y-6 lg:col-span-5">
          <div className="h-40 animate-pulse rounded-3xl border border-line bg-card" />
          <div className="h-40 animate-pulse rounded-3xl border border-line bg-card" />
        </div>
      </div>
    </main>
  );
}
