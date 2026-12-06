"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/client/api-client";
import { Button } from "@/components/ui/button";

export function LogoutButton({ className = "" }: { className?: string }) {
  const router = useRouter();
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  async function logout() {
    if (loading) return;
    setLoading(true);
    setFailed(false);
    const result = await apiRequest("/api/auth/logout", { method: "POST", body: {} });
    if (!result.ok) {
      setLoading(false);
      setFailed(true);
      return;
    }
    router.replace("/login");
    router.refresh();
  }

  return (
    <span className="inline-flex flex-col items-start">
      <Button variant="secondary" size="sm" className={className} loading={loading} loadingText="Logging out…" onClick={logout}>
        Log out
      </Button>
      {failed ? (
        <span role="alert" className="mt-1 text-xs font-medium text-danger">
          Could not log out. Try again.
        </span>
      ) : null}
    </span>
  );
}
