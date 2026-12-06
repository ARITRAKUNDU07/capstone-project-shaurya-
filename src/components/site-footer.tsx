import Link from "next/link";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-line bg-card/60">
      <div className="mx-auto flex max-w-6xl flex-col justify-between gap-4 px-4 py-8 text-sm text-muted sm:flex-row sm:items-center sm:px-6">
        <div>
          <p className="font-display text-base font-bold text-ink">Shaurya Store</p>
          <p className="mt-0.5 text-xs">Thoughtful everyday essentials. All prices inclusive of GST in INR (₹).</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-4 text-xs font-semibold">
          <Link href="/" className="hover:text-brand">
            Catalogue
          </Link>
          <Link href="/cart" className="hover:text-brand">
            Cart
          </Link>
          <Link href="/orders" className="hover:text-brand">
            Orders
          </Link>
          <Link href="/profile" className="hover:text-brand">
            Profile
          </Link>
        </nav>
      </div>
    </footer>
  );
}
