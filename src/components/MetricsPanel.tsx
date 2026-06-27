import type { Metrics } from "@/types";

/**
 * Minimal KPI strip: total + each major funnel stage rendered as evenly-spaced
 * cells separated by hairlines (no boxy cards). Each cell shows the count, the
 * % of total, and a thin progress underline tinted with the stage color.
 */
export default function MetricsPanel({ metrics }: { metrics: Metrics }) {
  const { total, stageMetrics } = metrics;

  const cells = [
    { id: "total", name: "Total Students", count: total, rate: 1, color: "#1c1c1f", isTotal: true },
    ...stageMetrics.map((s) => ({ ...s, isTotal: false })),
  ];

  return (
    <div className="surface">
      <div className="grid grid-cols-2 divide-neutral-100 sm:grid-cols-3 sm:divide-x lg:grid-cols-6">
        {cells.map((c, i) => (
          <div
            key={c.id}
            className={[
              "relative px-4 py-4",
              // Add internal dividers on small grids without doubling edges.
              i % 2 === 0 ? "border-r border-neutral-100 sm:border-r-0" : "",
              i >= 2 ? "border-t border-neutral-100 sm:border-t-0" : "",
              "lg:border-t-0",
            ].join(" ")}
          >
            <div className="flex items-center gap-1.5">
              {!c.isTotal && (
                <span className="inline-block h-2 w-2 rounded-full" style={{ background: c.color }} />
              )}
              <p className="eyebrow truncate" title={c.name}>
                {c.name}
              </p>
            </div>

            <div className="mt-2 flex items-baseline gap-1.5">
              <span className="text-2xl font-semibold tabular-nums tracking-tight text-neutral-900">
                {c.count}
              </span>
              {!c.isTotal && (
                <span className="text-xs font-medium tabular-nums text-neutral-400">
                  {(c.rate * 100).toFixed(0)}%
                </span>
              )}
            </div>

            <div className="mt-3 h-[3px] w-full overflow-hidden rounded-full bg-neutral-100">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${Math.round(c.rate * 100)}%`,
                  background: c.isTotal ? "#d4d4d8" : c.color,
                }}
              />
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
