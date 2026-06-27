import { useEffect, useMemo, useRef, useState } from "react";
import * as d3 from "d3";
import type { Metrics } from "@/types";

/**
 * Treemap of final-status outcomes: rectangle area ∝ number of students ending
 * in each terminal bucket. A compact, proportion-first complement to the Sankey.
 */
export default function StatusTreemap({ metrics }: { metrics: Metrics }) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(720);
  const height = 420;

  useEffect(() => {
    const el = wrapRef.current;
    if (!el) return;
    const ro = new ResizeObserver((entries) => {
      for (const e of entries) setWidth(Math.max(320, Math.floor(e.contentRect.width)));
    });
    ro.observe(el);
    setWidth(Math.max(320, el.clientWidth));
    return () => ro.disconnect();
  }, []);

  const { total, finalStatusMetrics } = metrics;

  const leaves = useMemo(() => {
    type Leaf = { id: string; name: string; count: number; color: string; rate: number };
    type TreeDatum = { id: string; name?: string; count?: number; color?: string; rate?: number; children?: Leaf[] };
    const data = finalStatusMetrics.filter((m) => m.count > 0);
    if (data.length === 0) return [] as d3.HierarchyRectangularNode<TreeDatum>[];
    const root = d3
      .hierarchy<TreeDatum>({ id: "root", children: data })
      .sum((d) => d.count ?? 0)
      .sort((a, b) => (b.value ?? 0) - (a.value ?? 0));
    d3.treemap<TreeDatum>().size([width, height]).paddingInner(4).round(true)(root);
    return root.leaves() as d3.HierarchyRectangularNode<TreeDatum>[];
  }, [finalStatusMetrics, width, height]);

  if (total === 0 || leaves.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-500">
        No outcomes to display for the current filters.
      </div>
    );
  }

  return (
    <div ref={wrapRef} className="py-2">
      <svg width={width} height={height} className="block">
        {leaves.map((leaf) => {
          const raw = leaf.data;
          const d = {
            id: raw.id,
            name: raw.name ?? "",
            count: raw.count ?? 0,
            color: raw.color ?? "#94a3b8",
            rate: raw.rate ?? 0,
          };
          const w = leaf.x1 - leaf.x0;
          const h = leaf.y1 - leaf.y0;
          const showText = w > 70 && h > 38;
          const showSub = w > 70 && h > 56;
          return (
            <g key={d.id} transform={`translate(${leaf.x0},${leaf.y0})`}>
              <title>{`${d.name}: ${d.count} (${(d.rate * 100).toFixed(1)}%)`}</title>
              <rect width={w} height={h} rx={6} fill={d.color} className="transition-opacity hover:opacity-90" />
              {showText && (
                <text x={10} y={22} fill="#fff" fontSize={13} fontWeight={700} className="select-none">
                  {d.name}
                </text>
              )}
              {showSub && (
                <text x={10} y={42} fill="#ffffffcc" fontSize={12} fontWeight={600} className="select-none">
                  {d.count} · {(d.rate * 100).toFixed(1)}%
                </text>
              )}
            </g>
          );
        })}
      </svg>
      <p className="px-1 pt-2 text-xs text-slate-400">
        Rectangle area is proportional to the number of students ending in each final status.
      </p>
    </div>
  );
}
