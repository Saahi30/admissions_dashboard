import { useState } from "react";
import type { ValidationIssue } from "@/types";

/** Data Quality / validation panel — minimal, non-blocking. */
export default function DataQuality({
  issues,
  total,
}: {
  issues: ValidationIssue[];
  total: number;
}) {
  const flagged = issues.reduce((n, i) => n + i.count, 0);
  const clean = flagged === 0;

  return (
    <div className="surface p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-semibold text-neutral-900">Data quality</h3>
        <span
          className={
            clean
              ? "inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[11px] font-semibold text-emerald-600"
              : "inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[11px] font-semibold text-amber-600"
          }
        >
          <span className={`h-1.5 w-1.5 rounded-full ${clean ? "bg-emerald-500" : "bg-amber-500"}`} />
          {clean ? "All clear" : `${flagged} flagged`}
        </span>
      </div>
      <p className="mt-1 text-xs text-neutral-400">
        {clean
          ? "No inconsistencies in the current view."
          : `${flagged} of ${total} rows need attention.`}
      </p>

      {clean ? (
        <div className="mt-4 flex flex-col items-center justify-center gap-2 rounded-xl bg-neutral-50 py-7 text-center">
          <svg className="h-6 w-6 text-emerald-500" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
            <polyline points="22 4 12 14.01 9 11.01" />
          </svg>
          <p className="text-sm font-medium text-neutral-500">Funnel transitions are consistent</p>
        </div>
      ) : (
        <ul className="mt-4 space-y-2">
          {issues.map((issue) => (
            <IssueRow key={issue.type} issue={issue} />
          ))}
        </ul>
      )}
    </div>
  );
}

function IssueRow({ issue }: { issue: ValidationIssue }) {
  const [open, setOpen] = useState(false);
  return (
    <li className="overflow-hidden rounded-xl border border-neutral-200">
      <button
        onClick={() => setOpen((o) => !o)}
        className="flex w-full items-center gap-3 px-3 py-2.5 text-left transition hover:bg-neutral-50"
      >
        <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-amber-50 text-amber-600">
          <svg className="h-3.5 w-3.5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
            <path d="M10.29 3.86 1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
            <line x1="12" y1="9" x2="12" y2="13" />
            <line x1="12" y1="17" x2="12.01" y2="17" />
          </svg>
        </span>
        <span className="min-w-0 flex-1">
          <span className="block truncate text-sm font-medium text-neutral-800">{issue.title}</span>
        </span>
        <span className="shrink-0 text-sm font-bold tabular-nums text-amber-600">{issue.count}</span>
        <svg
          className={`h-4 w-4 shrink-0 text-neutral-300 transition-transform ${open ? "rotate-90" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="9 18 15 12 9 6" />
        </svg>
      </button>
      {open && (
        <div className="border-t border-neutral-100 bg-neutral-50/60 px-3 py-3">
          <p className="text-xs leading-relaxed text-neutral-500">{issue.description}</p>
          <p className="mb-1.5 mt-3 eyebrow">Sample students</p>
          <div className="flex flex-wrap gap-1.5">
            {issue.sampleNames.map((n, i) => (
              <span
                key={i}
                className="rounded-md bg-white px-2 py-0.5 text-xs text-neutral-600 ring-1 ring-neutral-200"
              >
                {n}
              </span>
            ))}
          </div>
        </div>
      )}
    </li>
  );
}
