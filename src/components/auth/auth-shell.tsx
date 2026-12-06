export function AuthShell({ title, subtitle, children }: { title: string; subtitle: string; children: React.ReactNode }) {
  return (
    <main className="mx-auto grid min-h-[calc(100dvh-4rem)] max-w-5xl items-center gap-8 px-4 py-8 sm:px-6 md:grid-cols-2 md:gap-14">
      <section aria-hidden="true" className="hidden rounded-3xl bg-brand p-10 text-white md:block">
        <p className="text-sm font-semibold uppercase tracking-widest text-white/80">Shaurya Store</p>
        <p className="mt-4 font-display text-4xl font-bold leading-tight">Everyday things, picked well.</p>
        <ul className="mt-8 space-y-3 text-white/90">
          <li>✓ Prices in INR, no surprises at checkout</li>
          <li>✓ Cash on Delivery on every order</li>
          <li>✓ Cancel any time before we ship</li>
        </ul>
      </section>

      <section className="w-full">
        <h1 className="font-display text-3xl font-bold">{title}</h1>
        <p className="mt-1.5 text-muted">{subtitle}</p>
        <div className="mt-6 rounded-2xl border border-line bg-card p-5 shadow-sm sm:p-7">{children}</div>
      </section>
    </main>
  );
}
