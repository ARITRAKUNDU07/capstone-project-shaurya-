type Tone = "error" | "success" | "info" | "warning";

const tones: Record<Tone, string> = {
  error: "border-danger/30 bg-danger-soft text-danger",
  success: "border-leaf/30 bg-leaf-soft text-leaf",
  info: "border-line bg-brand-soft text-ink",
  warning: "border-warn/30 bg-warn-soft text-warn",
};

/** Inline message banner. Errors use role="alert" (assertive); others use role="status". */
export function Alert({ tone = "info", children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <div role={tone === "error" ? "alert" : "status"} className={`rounded-lg border px-4 py-3 text-sm font-medium ${tones[tone]}`}>
      {children}
    </div>
  );
}
