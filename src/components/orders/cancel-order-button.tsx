"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { apiRequest } from "@/lib/client/api-client";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/alert";

export function CancelOrderButton({ orderId }: { orderId: string }) {
  const router = useRouter();
  const [confirming, setConfirming] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleCancel() {
    if (loading) return;
    setError(null);
    setLoading(true);
    const res = await apiRequest(`/api/orders/${orderId}/cancel`, { method: "POST", body: {} });
    setLoading(false);
    if (!res.ok) {
      setError(res.error.message);
      setConfirming(false);
      return;
    }
    setConfirming(false);
    router.refresh();
  }

  return (
    <div className="space-y-3">
      {error ? <Alert tone="error">{error}</Alert> : null}

      {!confirming ? (
        <Button variant="secondary" size="sm" className="border-danger/40 text-danger hover:bg-danger-soft" onClick={() => setConfirming(true)}>
          Cancel order
        </Button>
      ) : (
        <div className="flex flex-wrap items-center gap-2 rounded-xl border border-danger/30 bg-danger-soft p-3 text-sm">
          <span className="font-medium text-danger">Cancel this order and restore stock?</span>
          <Button variant="danger" size="sm" loading={loading} loadingText="Cancelling…" onClick={handleCancel}>
            Yes, cancel order
          </Button>
          <Button variant="secondary" size="sm" disabled={loading} onClick={() => setConfirming(false)}>
            Keep order
          </Button>
        </div>
      )}
    </div>
  );
}
