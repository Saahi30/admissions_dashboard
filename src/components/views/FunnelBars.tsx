import { useState } from "react";
import { ROOT_NODE, PIPELINE_STAGES } from "@/lib/funnel";
import type { Metrics } from "@/types";

/**
 * Classic vertical funnel: one horizontal bar per stage, width proportional to
 * the count that reached it. Shows absolute count, % of total, and step-to-step
 * conversion / drop-off — the same data as the Sankey, read top-to-bottom.
 */
export default function FunnelBars({ metrics }: { metrics: Metrics }) {
  const { total, stageMetrics } = metrics;
  const [hover, setHover] = useState<string | null>(null);

  // Rows = Total Students + every pipeline stage, in canonical order.
  const rows = [
    { id: ROOT_NODE.id, name: ROOT_NODE.name, count: total, color: ROOT_NODE.color },
    ...PIPELINE_STAGES.map((st) => {
      const m = stageMetrics.find((x) => x.id === st.id)!;
      return { id: st.id, name: st.label, count: m.count, color: m.color };
    }),
  ];

  if (total === 0) return <EmptyState />;

  return (
    <div className="space-y-2.5 px-1 py-2">
      {rows.map((row, i) => {
        const prev = i === 0 ? row.count : rows[i - 1].count;
        const widthPct = total ? (row.count / total) * 100 : 0;
        const ofTotal = total ? (row.count / total) * 100 : 0;
        const stepConv = prev ? (row.count / prev) * 100 : 0;
        const dropped = prev - row.count;
        const isHover = hover === row.id;
        return (
          <div
            key={row.id}
            onMouseEnter={() => setHover(row.id)}
            onMouseLeave={() => setHover(null)}
            className="group"
          >
            <div className="mb-1 flex items-baseline justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: row.color }} />
                <span className="text-sm font-semibold text-slate-700">{row.name}</span>
                {i > 0 && (
                  <span className="text-[11px] font-medium text-slate-400">
                    step conv. {stepConv.toFixed(0)}%
                    {dropped > 0 && <span className="text-rose-400"> · −{dropped}</span>}
                  </span>
                )}
              </div>
              <div className="text-sm tabular-nums">
                <span className="font-bold text-slate-800">{row.count}</span>
                <span className="ml-1.5 text-slate-400">{ofTotal.toFixed(1)}%</span>
              </div>
            </div>
            <div className="h-7 w-full overflow-hidden rounded-lg bg-slate-100">
              <div
                className="flex h-full items-center justify-end rounded-lg px-2 transition-all duration-300"
                style={{
                  width: `${Math.max(widthPct, row.count > 0 ? 3 : 0)}%`,
                  background: row.color,
                  opacity: isHover ? 1 : 0.9,
                }}
              >
                {widthPct > 12 && (
                  <span className="text-xs font-bold text-white drop-shadow-sm">{row.count}</span>
                )}
              </div>
            </div>
          </div>
        );
      })}
      <p className="pt-1 text-xs text-slate-400">
        Bar width = share of total students reaching each stage. “Step conv.” compares each stage to the one above it.
      </p>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="flex h-80 items-center justify-center text-sm text-slate-500">
      No students match the current filters.
    </div>
  );
}
