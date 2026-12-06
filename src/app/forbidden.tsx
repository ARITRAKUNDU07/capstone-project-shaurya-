import Link from "next/link";
import { buttonClasses } from "@/components/ui/button";

export default function ForbiddenPage() {
  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="rounded-full bg-danger-soft px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-danger">
        403 · Access denied
      </p>
      <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">You cannot view this page</h1>
      <p className="mt-3 text-muted">
        Your account does not have permission to access this resource.
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Link href="/" className={buttonClasses("primary", "md")}>
          Back to shop
        </Link>
        <Link href="/orders" className={buttonClasses("secondary", "md")}>
          View my orders
        </Link>
      </div>
    </main>
  );
}
