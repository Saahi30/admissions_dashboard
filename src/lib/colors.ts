/**
 * Central palette. Node colors drive node fills AND the per-link gradients,
 * so editing a color here updates both at once.
 *
 * Color story: cool blues/teals = early funnel progress, greens = commitment,
 * warm/red = drop-offs / negative outcomes.
 */
export const NODE_COLORS: Record<string, string> = {
  total: "#94a3b8", // slate-400  (root)
  "campus-visit": "#38bdf8", // sky-400
  "10k-paid": "#06b6d4", // cyan-500
  "81k-paid": "#14b8a6", // teal-500
  "hostel-1st-fees": "#10b981", // emerald-500
  "hostel-occupancy": "#22c55e", // green-500
  "sem-fees": "#059669", // emerald-600 (ideal completion)
  refund: "#ef4444", // red-500
  peep: "#8b5cf6", // violet-500
  "81k-only": "#f59e0b", // amber-500
  "10k-only": "#f97316", // orange-500
  "no-convert": "#64748b", // slate-500
};

/** Shared UI accent colors. */
export const UI = {
  accent: "#4f46e5", // indigo-600
  accentSoft: "#eef2ff",
};
