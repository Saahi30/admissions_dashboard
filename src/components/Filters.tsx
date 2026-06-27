import clsx from "clsx";
import type { FilterOption, Filters as FiltersType } from "@/types";

type Dim = "batch" | "specialization" | "category" | "counsellor";

interface Props {
  filters: FiltersType;
  options: {
    batch: FilterOption[];
    specialization: FilterOption[];
    category: FilterOption[];
    counsellor: FilterOption[];
  };
  filteredCount: number;
  totalCount: number;
  onToggle: (dim: Dim, value: string) => void;
  onClear: (dim: Dim) => void;
  onResetAll: () => void;
}

export default function Filters({
  filters,
  options,
  filteredCount,
  totalCount,
  onToggle,
  onClear,
  onResetAll,
}: Props) {
  const activeCount =
    filters.batch.size +
    filters.specialization.size +
    filters.category.size +
    filters.counsellor.size;
  const anyActive = activeCount > 0;
  const pctShown = totalCount ? Math.round((filteredCount / totalCount) * 100) : 0;

  return (
    <div className="surface p-5">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2">
          <h3 className="text-sm font-semibold text-neutral-900">Filters</h3>
          {anyActive && (
            <span className="rounded-full bg-neutral-900 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-white">
              {activeCount}
            </span>
          )}
        </div>
        <button
          onClick={onResetAll}
          disabled={!anyActive}
          className={clsx(
            "text-xs font-medium transition",
            anyActive ? "text-neutral-500 hover:text-neutral-900" : "text-neutral-300",
          )}
        >
          Clear all
        </button>
      </div>

      {/* Result summary with a thin progress bar */}
      <div className="mt-3">
        <div className="flex items-baseline justify-between">
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-neutral-900">
            {filteredCount}
          </span>
          <span className="text-xs text-neutral-400">of {totalCount} · {pctShown}%</span>
        </div>
        <div className="mt-2 h-1 w-full overflow-hidden rounded-full bg-neutral-100">
          <div
            className="h-full rounded-full bg-neutral-800 transition-all duration-500"
            style={{ width: `${pctShown}%` }}
          />
        </div>
      </div>

      <div className="mt-5 space-y-6">
        <CheckGroup
          title="PEC Batch"
          hint="Empty = all batches"
          options={options.batch}
          selected={filters.batch as unknown as Set<string>}
          onToggle={(v) => onToggle("batch", v)}
          onClear={() => onClear("batch")}
        />
        <CheckGroup
          title="Specialization"
          options={options.specialization}
          selected={filters.specialization as unknown as Set<string>}
          onToggle={(v) => onToggle("specialization", v)}
          onClear={() => onClear("specialization")}
        />
        <CheckGroup
          title="Category"
          options={options.category}
          selected={filters.category as unknown as Set<string>}
          onToggle={(v) => onToggle("category", v)}
          onClear={() => onClear("category")}
        />
        <CheckGroup
          title="Admission Counsellor"
          options={options.counsellor}
          selected={filters.counsellor as unknown as Set<string>}
          onToggle={(v) => onToggle("counsellor", v)}
          onClear={() => onClear("counsellor")}
        />
      </div>
    </div>
  );
}

interface GroupProps {
  title: string;
  hint?: string;
  options: FilterOption[];
  selected: Set<string>;
  onToggle: (value: string) => void;
  onClear: () => void;
}

function CheckGroup({ title, hint, options, selected, onToggle, onClear }: GroupProps) {
  const all = selected.size === 0;
  const scroll = options.length > 7;
  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <div className="flex items-baseline gap-2">
          <h4 className="eyebrow">{title}</h4>
          {hint && all && <span className="text-[10px] text-neutral-300">{hint}</span>}
        </div>
        {!all && (
          <button
            onClick={onClear}
            className="text-[11px] font-medium text-neutral-500 transition hover:text-neutral-900"
          >
            Clear
          </button>
        )}
      </div>
      <div className={clsx("space-y-0.5", scroll && "scroll-thin max-h-52 overflow-y-auto pr-1")}>
        {options.map((opt) => {
          const checked = selected.has(opt.value);
          return (
            <button
              key={opt.value}
              onClick={() => onToggle(opt.value)}
              className={clsx(
                "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left transition",
                checked ? "bg-neutral-100" : "hover:bg-neutral-50",
              )}
            >
              <span
                className={clsx(
                  "flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-md border transition",
                  checked ? "border-neutral-900 bg-neutral-900" : "border-neutral-300 bg-white",
                )}
              >
                {checked && (
                  <svg className="h-3 w-3 text-white" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={3.2} strokeLinecap="round" strokeLinejoin="round">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </span>
              <span
                className={clsx(
                  "flex-1 truncate text-sm",
                  checked ? "font-medium text-neutral-900" : "text-neutral-600",
                )}
              >
                {opt.label}
              </span>
              <span className="text-[11px] tabular-nums text-neutral-400">{opt.count}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
