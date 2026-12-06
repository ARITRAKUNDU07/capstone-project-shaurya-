export default function ProductDetailLoading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6 sm:py-10" aria-busy="true" aria-label="Loading product">
      <div className="mb-6 h-5 w-64 animate-pulse rounded bg-card" />
      <div className="grid gap-8 lg:grid-cols-12">
        <div className="aspect-[4/3] animate-pulse rounded-2xl border border-line bg-card lg:col-span-6" />
        <div className="h-96 animate-pulse rounded-3xl border border-line bg-card p-8 lg:col-span-6" />
      </div>
    </main>
  );
}
