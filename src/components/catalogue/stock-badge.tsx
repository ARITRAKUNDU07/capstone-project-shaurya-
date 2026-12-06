export function StockBadge({ stock, showCount = false }: { stock: number; showCount?: boolean }) {
  if (stock <= 0) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-danger-soft px-2.5 py-0.5 text-xs font-semibold text-danger">
        <span className="h-1.5 w-1.5 rounded-full bg-danger" aria-hidden="true" />
        Out of stock
      </span>
    );
  }

  if (stock <= 5) {
    return (
      <span className="inline-flex items-center gap-1.5 rounded-full bg-warn-soft px-2.5 py-0.5 text-xs font-semibold text-warn">
        <span className="h-1.5 w-1.5 rounded-full bg-warn" aria-hidden="true" />
        Only {stock} left
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-leaf-soft px-2.5 py-0.5 text-xs font-semibold text-leaf">
      <span className="h-1.5 w-1.5 rounded-full bg-leaf" aria-hidden="true" />
      {showCount ? `In stock (${stock} available)` : "In stock"}
    </span>
  );
}
