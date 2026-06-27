import { useMemo, useState } from "react";
import type { FunnelGraph, FunnelNode } from "@/types";

/**
 * Flow matrix: a heatmap where cell [source row, target col] encodes the number
 * of students that transitioned directly between two adjacent funnel nodes.
 * Same link data as the Sankey, presented as an explicit grid for precise reads.
 */
export default function FlowMatrix({ graph }: { graph: FunnelGraph }) {
  const [hover, setHover] = useState<{ s: string; t: string } | null>(null);

  const { sources, targets, valueAt, maxVal, rowTotals, colTotals } = useMemo(() => {
    const order = new Map<string, FunnelNode>();
    graph.nodes.forEach((n) => order.set(n.id, n));

    // Sources = any node that appears as a link source; targets likewise.
    const srcIds = new Set<string>();
    const tgtIds = new Set<string>();
    const map = new Map<string, number>();
    let max = 0;
    for (const l of graph.links) {
      srcIds.add(l.sourceId);
      tgtIds.add(l.targetId);
      map.set(`${l.sourceId}>>${l.targetId}`, l.value);
      if (l.value > max) max = l.value;
    }
    const byLayer = (a: string, b: string) =>
      (order.get(a)?.layer ?? 0) - (order.get(b)?.layer ?? 0);

    const sources = [...srcIds].sort(byLayer).map((id) => order.get(id)!).filter(Boolean);
    const targets = [...tgtIds].sort(byLayer).map((id) => order.get(id)!).filter(Boolean);

    const valueAt = (s: string, t: string) => map.get(`${s}>>${t}`) ?? 0;
    const rowTotals = new Map<string, number>();
    const colTotals = new Map<string, number>();
    for (const s of sources) {
      let r = 0;
      for (const t of targets) r += valueAt(s.id, t.id);
      rowTotals.set(s.id, r);
    }
    for (const t of targets) {
      let c = 0;
      for (const s of sources) c += valueAt(s.id, t.id);
      colTotals.set(t.id, c);
    }
    return { sources, targets, valueAt, maxVal: max, rowTotals, colTotals };
  }, [graph]);

  if (graph.metrics.total === 0 || sources.length === 0) {
    return (
      <div className="flex h-80 items-center justify-center text-sm text-slate-500">
        No transitions to display for the current filters.
      </div>
    );
  }

  const cellColor = (v: number) => {
    if (v === 0) return "transparent";
    const t = maxVal ? v / maxVal : 0;
    // Indigo ramp from light to saturated.
    const light = 0.12 + t * 0.88;
    return `rgba(79, 70, 229, ${light.toFixed(3)})`;
  };

  return (
    <div className="scroll-thin overflow-x-auto py-2">
      <table className="border-separate border-spacing-0 text-sm">
        <thead>
          <tr>
            <th className="sticky left-0 z-10 bg-white px-3 py-2 text-left text-xs font-semibold uppercase tracking-wide text-slate-400">
              From ＼ To
            </th>
            {targets.map((t) => (
              <th key={t.id} className="px-2 py-2 text-center align-bottom">
                <div className="flex flex-col items-center gap-1">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: t.color }} />
                  <span className="max-w-[88px] text-[11px] font-semibold leading-tight text-slate-600">
                    {t.name}
                  </span>
                </div>
              </th>
            ))}
            <th className="px-3 py-2 text-center text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              Out
            </th>
          </tr>
        </thead>
        <tbody>
          {sources.map((s) => (
            <tr key={s.id}>
              <th className="sticky left-0 z-10 bg-white px-3 py-2 text-left">
                <div className="flex items-center gap-2">
                  <span className="inline-block h-2.5 w-2.5 rounded-sm" style={{ background: s.color }} />
                  <span className="whitespace-nowrap text-xs font-semibold text-slate-600">{s.name}</span>
                </div>
              </th>
              {targets.map((t) => {
                const v = valueAt(s.id, t.id);
                const isHover = hover?.s === s.id && hover?.t === t.id;
                const rowHi = hover?.s === s.id;
                const colHi = hover?.t === t.id;
                return (
                  <td
                    key={t.id}
                    onMouseEnter={() => setHover({ s: s.id, t: t.id })}
                    onMouseLeave={() => setHover(null)}
                    title={v ? `${v} students: ${s.name} → ${t.name}` : ""}
                    className="border border-slate-100 p-0 text-center"
                  >
                    <div
                      className="flex h-10 min-w-[64px] items-center justify-center transition-all"
                      style={{
                        background: cellColor(v),
                        outline: isHover ? "2px solid #4f46e5" : "none",
                        outlineOffset: "-2px",
                        opacity: hover && !rowHi && !colHi ? 0.55 : 1,
                      }}
                    >
                      <span
                        className="text-xs font-bold tabular-nums"
                        style={{ color: v / (maxVal || 1) > 0.55 ? "#fff" : "#334155" }}
                      >
                        {v || ""}
                      </span>
                    </div>
                  </td>
                );
              })}
              <td className="px-3 text-center text-xs font-bold tabular-nums text-slate-500">
                {rowTotals.get(s.id) ?? 0}
              </td>
            </tr>
          ))}
          <tr>
            <th className="sticky left-0 z-10 bg-white px-3 py-2 text-left text-[11px] font-semibold uppercase tracking-wide text-slate-400">
              In
            </th>
            {targets.map((t) => (
              <td key={t.id} className="px-2 py-2 text-center text-xs font-bold tabular-nums text-slate-500">
                {colTotals.get(t.id) ?? 0}
              </td>
            ))}
            <td />
          </tr>
        </tbody>
      </table>
      <p className="px-1 pt-2 text-xs text-slate-400">
        Each cell = students moving directly from a row stage to a column stage. Darker = more students.
      </p>
    </div>
  );
}
