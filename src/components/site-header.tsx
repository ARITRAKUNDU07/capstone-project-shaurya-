import Link from "next/link";
import { getCurrentUser } from "@/lib/auth/guards";
import { getCartBadgeCount } from "@/lib/data/cart";
import { LogoutButton } from "@/components/auth/logout-button";
import { buttonClasses } from "@/components/ui/button";

export async function SiteHeader() {
  let user = null;
  let cartCount = 0;
  try {
    user = await getCurrentUser();
    cartCount = user ? await getCartBadgeCount(user.id) : 0;
  } catch {
    // Gracefully degrade to guest header if the database or JWT_SECRET is not configured yet.
  }

  const navLink = "inline-flex items-center gap-1.5 rounded-md px-3 py-2 text-sm font-semibold text-ink hover:bg-brand-soft";

  return (
    <header className="sticky top-0 z-30 border-b border-line bg-paper/90 backdrop-blur">
      <div className="mx-auto flex max-w-6xl flex-wrap items-center gap-x-4 gap-y-1 px-4 py-2 sm:px-6">
        <Link href="/" className="flex items-center gap-2 py-1 font-display text-xl font-bold" aria-label="Shaurya Store home">
          <span aria-hidden="true" className="grid h-8 w-8 place-items-center rounded-lg bg-brand text-sm text-white">
            S
          </span>
          Shaurya Store
        </Link>

        <nav aria-label="Main" className="order-3 -mx-2 flex w-full gap-1 overflow-x-auto sm:order-none sm:mx-0 sm:w-auto sm:flex-1">
          <Link href="/" className={navLink}>
            Shop
          </Link>
          <Link href="/cart" className={navLink}>
            <span>Cart</span>
            {cartCount > 0 ? (
              <span
                data-testid="header-cart-count"
                className="rounded-full bg-brand px-2 py-0.5 text-xs font-bold leading-none text-white"
              >
                {cartCount}
              </span>
            ) : null}
          </Link>
          <Link href="/orders" className={navLink}>
            My orders
          </Link>
          {user?.role === "ADMIN" ? (
            <Link href="/admin" className={`${navLink} text-brand`}>
              Admin
            </Link>
          ) : null}
        </nav>

        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <>
              <Link
                href="/profile"
                className="max-w-36 truncate rounded-md px-2 py-2 text-sm font-semibold hover:bg-brand-soft"
                title={user.email}
              >
                {user.name}
              </Link>
              <LogoutButton />
            </>
          ) : (
            <>
              <Link href="/login" className={buttonClasses("ghost", "sm")}>
                Log in
              </Link>
              <Link href="/register" className={buttonClasses("primary", "sm")}>
                Sign up
              </Link>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
