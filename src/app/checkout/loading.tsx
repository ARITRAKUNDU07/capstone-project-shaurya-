export default function CheckoutLoading() {
  return (
    <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6" aria-busy="true" aria-label="Loading checkout">
      <div className="h-9 w-44 animate-pulse rounded bg-card" />
      <div className="mt-6 grid gap-8 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <div className="h-72 animate-pulse rounded-3xl border border-line bg-card" />
          <div className="h-48 animate-pulse rounded-3xl border border-line bg-card" />
        </div>
        <div className="h-80 animate-pulse rounded-3xl border border-line bg-card lg:col-span-5" />
      </div>
    </main>
  );
}
