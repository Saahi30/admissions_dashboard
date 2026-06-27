import clsx from "clsx";
import type { ReactNode } from "react";

export type ViewType = "sankey" | "funnel" | "matrix" | "treemap";

export const VIEW_OPTIONS: { id: ViewType; label: string; desc: string; icon: ReactNode }[] = [
  {
    id: "sankey",
    label: "Sankey",
    desc: "Full flow of students across every stage",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 5h4c4 0 4 6 8 6h6" />
        <path d="M3 12h4c4 0 4 7 8 7h6" />
        <path d="M3 19h3" />
      </svg>
    ),
  },
  {
    id: "funnel",
    label: "Funnel bars",
    desc: "Stage-by-stage conversion & drop-off",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <path d="M3 5h18" />
        <path d="M6 12h12" />
        <path d="M9 19h6" />
      </svg>
    ),
  },
  {
    id: "matrix",
    label: "Flow matrix",
    desc: "Transition counts as a heatmap grid",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 9h18M3 15h18M9 3v18M15 3v18" />
      </svg>
    ),
  },
  {
    id: "treemap",
    label: "Outcome treemap",
    desc: "Final-status composition by area",
    icon: (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
        <rect x="3" y="3" width="18" height="18" rx="2" />
        <path d="M3 14h10M13 3v18M13 9h8" />
      </svg>
    ),
  },
];

interface Props {
  value: ViewType;
  onChange: (v: ViewType) => void;
}

export default function ViewSwitcher({ value, onChange }: Props) {
  const active = VIEW_OPTIONS.find((v) => v.id === value);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div className="min-w-0">
        <h2 className="text-sm font-semibold text-neutral-900">
          {active?.label ?? "Visualization"}
        </h2>
        {active && <p className="truncate text-xs text-neutral-400">{active.desc}</p>}
      </div>
      <div
        role="tablist"
        aria-label="Chart type"
        className="inline-flex flex-wrap gap-0.5 rounded-xl border border-neutral-200 bg-neutral-50 p-0.5"
      >
        {VIEW_OPTIONS.map((opt) => {
          const selected = opt.id === value;
          return (
            <button
              key={opt.id}
              role="tab"
              aria-selected={selected}
              title={opt.desc}
              onClick={() => onChange(opt.id)}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1.5 text-[13px] font-medium transition",
                selected
                  ? "bg-white text-neutral-900 shadow-sm ring-1 ring-neutral-200"
                  : "text-neutral-500 hover:text-neutral-800",
              )}
            >
              <span className="h-4 w-4">{opt.icon}</span>
              <span className="hidden md:inline">{opt.label}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
