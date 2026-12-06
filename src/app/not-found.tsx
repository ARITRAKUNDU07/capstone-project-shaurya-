import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

export default function NotFoundPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="rounded-full bg-brand-soft px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-brand">
        404 · Not found
      </p>
      <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">We could not find that page</h1>
      <p className="mt-3 text-muted">
        The link may be broken, or the item may have been archived from our catalogue.
      </p>
      <div className="mt-8">
        <Link href="/" className={buttonClasses("primary", "md")}>
          Browse catalogue
        </Link>
      </div>
    </main>
  );
}
