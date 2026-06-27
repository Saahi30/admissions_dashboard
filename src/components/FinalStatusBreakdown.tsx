import type { Metrics } from "@/types";

/** Final-status breakdown: a single composition bar + a clean outcome list. */
export default function FinalStatusBreakdown({ metrics }: { metrics: Metrics }) {
  const { total, finalStatusMetrics } = metrics;
  const present = finalStatusMetrics.filter((m) => m.count > 0);
  const ordered = [...finalStatusMetrics].sort((a, b) => b.count - a.count);

  return (
    <div className="surface p-5">
      <div className="flex items-baseline justify-between">
        <h3 className="text-sm font-semibold text-neutral-900">Final outcomes</h3>
        <span className="text-xs text-neutral-400">{total} students</span>
      </div>

      {/* Composition bar */}
      <div className="mt-4 flex h-2 w-full gap-0.5 overflow-hidden rounded-full">
        {total > 0 ? (
          present.map((m) => (
            <div
              key={m.id}
              title={`${m.name}: ${m.count} (${(m.rate * 100).toFixed(1)}%)`}
              className="h-full first:rounded-l-full last:rounded-r-full"
              style={{ width: `${(m.count / total) * 100}%`, background: m.color }}
            />
          ))
        ) : (
          <div className="h-full w-full bg-neutral-100" />
        )}
      </div>

      <ul className="mt-4 space-y-2.5">
        {ordered.map((m) => (
          <li key={m.id} className="flex items-center gap-2.5 text-sm">
            <span className="inline-block h-2 w-2 shrink-0 rounded-full" style={{ background: m.color }} />
            <span className="flex-1 truncate text-neutral-600">{m.name}</span>
            <span className="tabular-nums font-semibold text-neutral-900">{m.count}</span>
            <span className="w-10 text-right text-xs tabular-nums text-neutral-400">
              {(m.rate * 100).toFixed(0)}%
            </span>
          </li>
        ))}
      </ul>
    </div>
  );
}
