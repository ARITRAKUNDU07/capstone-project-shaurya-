"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Button, buttonClasses } from "@/components/ui/button";

type HealthIssue = {
  code: string;
  title: string;
  detail: string;
};

export default function GlobalErrorPage({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  const [issue, setIssue] = useState<HealthIssue | null>(null);

  useEffect(() => {
    console.error("[ui] error boundary caught:", error.message);
    fetch("/api/health", { cache: "no-store" })
      .then((r) => r.json())
      .then((body: { issue?: HealthIssue | null }) => {
        if (body?.issue) setIssue(body.issue);
      })
      .catch(() => {
        // Ignore network errors during health probe
      });
  }, [error]);

  return (
    <main className="mx-auto flex min-h-[calc(100dvh-4rem)] max-w-xl flex-col items-center justify-center px-4 py-16 text-center">
      <p className="rounded-full bg-danger-soft px-3.5 py-1 text-xs font-bold uppercase tracking-widest text-danger">
        {issue ? "Deployment configuration needed" : "Unexpected error"}
      </p>
      <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
        {issue ? issue.title : "Something went wrong"}
      </h1>
      <p className="mt-3 text-muted">
        {issue
          ? issue.detail
          : "We ran into a problem loading this page. Your cart and orders are safe—please try again."}
      </p>
      <div className="mt-8 flex flex-wrap justify-center gap-3">
        <Button onClick={reset}>Try again</Button>
        <Link href="/" className={buttonClasses("secondary", "md")}>
          Go home
        </Link>
      </div>
    </main>
  );
}
