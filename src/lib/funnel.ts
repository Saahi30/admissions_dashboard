import type {
  CategoryBand,
  FinalStatusMetric,
  Filters,
  FunnelGraph,
  FunnelLink,
  FunnelNode,
  SpecializationBucket,
  StageMetric,
  Student,
  TerminalId,
  ValidationIssue,
  ValidationIssueType,
} from "@/types";
import { NODE_COLORS } from "@/lib/colors";

/* ===========================================================================
 * STAGE DEFINITIONS  ←  EDIT HERE TO ADD / REMOVE / REORDER SANKEY STAGES
 * =========================================================================
 * The funnel is a fixed left-to-right pipeline. Every student is materialized
 * as an ordered path through the stages they actually reached, ending at
 * exactly one terminal node. d3-sankey then aligns nodes by `layer` so the
 * canonical column order is always preserved.
 *
 * To add a stage: append it to PIPELINE_STAGES with the next `layer`, give it a
 * color in src/lib/colors.ts, and implement `reached(student)`.
 * To remove a stage: delete its entry (its links simply disappear).
 * To reorder: change `layer` numbers (root = 0, terminals = highest layer).
 * ========================================================================= */

export interface StageDef {
  id: string;
  label: string;
  layer: number;
  /** Returns true if this student reached the stage. */
  reached: (s: Student) => boolean;
}

export interface TerminalDef {
  id: TerminalId;
  label: string;
  layer: number;
}

/** The funnel stages between the root and the terminal group. */
export const PIPELINE_STAGES: StageDef[] = [
  { id: "campus-visit", label: "Campus Visit", layer: 1, reached: (s) => s.campusVisit },
  { id: "10k-paid", label: "10K Paid", layer: 2, reached: (s) => s.paid10k },
  { id: "81k-paid", label: "81K Paid", layer: 3, reached: (s) => s.paid81k },
  { id: "hostel-1st-fees", label: "Hostel / 1st Fees", layer: 4, reached: (s) => s.hostelFeesStage },
  { id: "hostel-occupancy", label: "Hostel Occupancy", layer: 5, reached: (s) => s.hostelOccupied },
];

/** Terminal outcome nodes (all share the rightmost layer). */
export const TERMINALS: TerminalDef[] = [
  { id: "sem-fees", label: "Sem Fees Paid", layer: 6 },
  { id: "refund", label: "Refund", layer: 6 },
  { id: "peep", label: "PEEP", layer: 6 },
  { id: "81k-only", label: "81K Stage Only", layer: 6 },
  { id: "10k-only", label: "10K Stage Only", layer: 6 },
  { id: "no-convert", label: "Did Not Convert", layer: 6 },
];

export const TERMINAL_LABEL: Record<TerminalId, string> = TERMINALS.reduce(
  (acc, t) => {
    acc[t.id] = t.label;
    return acc;
  },
  {} as Record<TerminalId, string>,
);

export const ROOT_NODE: FunnelNode = {
  id: "total",
  name: "Total Students",
  layer: 0,
  color: NODE_COLORS.total,
};

/* ===========================================================================
 * PER-STUDENT STAGE DERIVATION
 * =========================================================================
 * Input is the raw column values for a single row; output is the set of stage
 * flags + the resolved terminal + any validation issues.
 *
 * Key rules (see the project spec):
 *  - paid81k  <=  "81k Paid"==Yes  OR  Status mentions "81K"
 *  - paid10k  <=  Status mentions "10K"  OR  paid81k (81k IMPLIES 10k)
 *  - 1st Fees <=  "1st Fees Paid"==Yes  OR  Status mentions "Sem Fees"
 *  - hostel   <=  "Hostel Paid"==Yes
 *  - combined "Hostel / 1st Fees" node = 1st Fees OR Hostel Paid
 *  - occupancy<=  "Hostel Occupancy"==Yes
 * ========================================================================= */

export interface RawStageInput {
  statusRaw: string;
  paid81kCol: boolean;
  firstFeesCol: boolean;
  hostelPaidCol: boolean;
  hostelOccCol: boolean;
  campusVisitCol: boolean;
}

export interface DerivedStages {
  campusVisit: boolean;
  paid10k: boolean;
  paid81k: boolean;
  firstFeesPaid: boolean;
  hostelPaid: boolean;
  hostelFeesStage: boolean;
  hostelOccupied: boolean;
  statusHas10K: boolean;
  statusHas81K: boolean;
  statusSemFees: boolean;
  finalStatus: TerminalId;
  issues: ValidationIssueType[];
}

export function deriveStageFlags(input: RawStageInput) {
  const status = input.statusRaw;

  // What the Status text itself explicitly encodes.
  const statusHas10K = /10\s*k/i.test(status);
  const statusHas81K = /81\s*k/i.test(status);
  const statusSemFees = /sem(?:ester)?[\s.]*fees/i.test(status);

  // Funnel booleans.
  const paid81k = input.paid81kCol || statusHas81K;
  const paid10k = statusHas10K || paid81k; // paying 81k logically requires 10k first
  const firstFeesPaid = input.firstFeesCol || statusSemFees;
  const hostelPaid = input.hostelPaidCol;
  const hostelFeesStage = firstFeesPaid || hostelPaid;
  const hostelOccupied = input.hostelOccCol;

  return {
    campusVisit: input.campusVisitCol,
    paid10k,
    paid81k,
    firstFeesPaid,
    hostelPaid,
    hostelFeesStage,
    hostelOccupied,
    statusHas10K,
    statusHas81K,
    statusSemFees,
  };
}

/**
 * Resolve exactly one terminal outcome for a student (MECE).
 * Priority: explicit final statuses first, then "stopped at stage X".
 */
export function deriveFinalStatus(
  statusRaw: string,
  flags: ReturnType<typeof deriveStageFlags>,
): TerminalId {
  if (/sem(?:ester)?[\s.]*fees/i.test(statusRaw)) return "sem-fees";
  if (/refund/i.test(statusRaw)) return "refund";
  if (/peep/i.test(statusRaw)) return "peep";
  if (flags.paid81k) return "81k-only";
  if (flags.paid10k) return "10k-only";
  return "no-convert";
}

/** Compute every derived field for a student, including validation flags. */
export function computeStudentStages(input: RawStageInput): DerivedStages {
  const flags = deriveStageFlags(input);
  const finalStatus = deriveFinalStatus(input.statusRaw, flags);

  const issues: ValidationIssueType[] = [];

  // Rule 1: 81K is marked but the Status text reflects NO payment stage at all.
  // (Refined from the literal "no 10K mention": statuses like "81K Paid" or
  // "Sem Fees Paid" never redundantly mention 10K, so the literal check would
  // false-positive on essentially every paying student. We flag only when the
  // status fails to account for any payment-related outcome — e.g. 81K Paid=Yes
  // but Status is "Follow up" / blank / "Document Pending".)
  const statusAccountsForPayment =
    flags.statusHas10K ||
    flags.statusHas81K ||
    flags.statusSemFees ||
    /refund/i.test(input.statusRaw) ||
    /peep/i.test(input.statusRaw);
  if (flags.paid81k && !statusAccountsForPayment) {
    issues.push("81k-without-10k");
  }

  // Rule 2: 1st Fees / Hostel marked but 81K stage never reached.
  if ((flags.firstFeesPaid || flags.hostelPaid) && !flags.paid81k) {
    issues.push("fees-without-81k");
  }
  // Extra integrity check: occupying a bed without Hostel Paid.
  if (flags.hostelOccupied && !flags.hostelPaid) {
    issues.push("occupancy-without-hostel");
  }

  return { ...flags, finalStatus, issues };
}

/* ===========================================================================
 * PATH MATERIALISATION
 * =========================================================================
 * Each student's path is the ordered list of reached nodes (no duplicates,
 * no backwards jumps — built in canonical layer order) terminated by their
 * terminal node. Consecutive pairs become (source, target) edges of value 1.
 * ========================================================================= */

export function buildPath(s: Student): string[] {
  const reached = PIPELINE_STAGES.filter((st) => st.reached(s)).map((st) => st.id);
  return ["total", ...reached, s.finalStatus];
}

/* ===========================================================================
 * FILTERING
 * ========================================================================= */

function inSet<T>(set: Set<T>, value: T): boolean {
  // Empty selection == "All" for that dimension.
  return set.size === 0 || set.has(value);
}

export function applyFilters(students: Student[], filters: Filters): Student[] {
  return students.filter(
    (s) =>
      inSet(filters.batch, s.batch) &&
      inSet(filters.specialization, s.specialization) &&
      inSet(filters.category, s.category) &&
      inSet(filters.counsellor, s.counsellor),
  );
}

/** Is a filter dimension actively restricting (i.e. not "All")? */
export function isFiltered(filters: Filters): boolean {
  return (
    filters.batch.size > 0 ||
    filters.specialization.size > 0 ||
    filters.category.size > 0 ||
    filters.counsellor.size > 0
  );
}

/* ===========================================================================
 * VALIDATION ISSUES
 * ========================================================================= */

const ISSUE_DEFS: {
  type: ValidationIssueType;
  title: string;
  description: string;
}[] = [
  {
    type: "81k-without-10k",
    title: "81K Paid but status shows no payment stage",
    description:
      "These students are marked as having paid 81K, yet their Status reflects no payment stage at all (not 10K / 81K / Sem Fees / Refund / PEEP) — typically a stale or mis-recorded status like “Follow up” or blank.",
  },
  {
    type: "fees-without-81k",
    title: "1st Fees / Hostel without 81K",
    description:
      "These students have 1st Fees Paid or Hostel Paid marked but never reached the 81K stage — those stages come after 81K.",
  },
  {
    type: "occupancy-without-hostel",
    title: "Hostel Occupancy without Hostel Paid",
    description:
      "These students are marked as occupying a hostel bed even though Hostel Paid is not set.",
  },
];

function buildValidationIssues(students: Student[]): ValidationIssue[] {
  return ISSUE_DEFS.map((def) => {
    const affected = students.filter((s) => s.issues.includes(def.type));
    return {
      ...def,
      count: affected.length,
      sampleStudentIds: affected.slice(0, 8).map((s) => s.id),
      sampleNames: affected.slice(0, 8).map((s) => s.name || `Student #${s.id}`),
    };
  }).filter((i) => i.count > 0);
}

/* ===========================================================================
 * THE PURE BUILD FUNCTION  →  buildFunnelGraph(students, filters)
 * =========================================================================
 * Returns everything the UI needs: Sankey nodes/links, KPI metrics and the
 * data-quality panel. Recomputed on every filter change by the caller.
 * ========================================================================= */

export function buildFunnelGraph(students: Student[], filters: Filters): FunnelGraph {
  const filtered = applyFilters(students, filters);
  const total = filtered.length;

  // 1) Aggregate (source,target) edges by counting identical paths.
  const edgeMap = new Map<string, number>();
  for (const s of filtered) {
    const path = buildPath(s);
    for (let i = 0; i < path.length - 1; i++) {
      const key = `${path[i]}>>${path[i + 1]}`;
      edgeMap.set(key, (edgeMap.get(key) ?? 0) + 1);
    }
  }

  // 2) Nodes = every node id that participates in at least one edge (+ root).
  const nodeIds = new Set<string>();
  for (const key of edgeMap.keys()) {
    const [src, tgt] = key.split(">>");
    nodeIds.add(src);
    nodeIds.add(tgt);
  }

  const nodes: FunnelNode[] = [];
  if (total > 0) nodes.push(ROOT_NODE);
  for (const st of PIPELINE_STAGES) {
    if (nodeIds.has(st.id)) {
      nodes.push({ id: st.id, name: st.label, layer: st.layer, color: NODE_COLORS[st.id] });
    }
  }
  for (const t of TERMINALS) {
    if (nodeIds.has(t.id)) {
      nodes.push({ id: t.id, name: t.label, layer: t.layer, color: NODE_COLORS[t.id] });
    }
  }

  // 3) Links.
  const links: FunnelLink[] = [];
  for (const [key, value] of edgeMap.entries()) {
    if (value <= 0) continue;
    const [sourceId, targetId] = key.split(">>");
    links.push({ sourceId, targetId, value });
  }

  // 4) KPI metrics (count + conversion rate for each stage).
  const stageMetrics: StageMetric[] = PIPELINE_STAGES.map((st) => {
    const count = filtered.reduce((n, s) => n + (st.reached(s) ? 1 : 0), 0);
    return {
      id: st.id,
      name: st.label,
      count,
      rate: total ? count / total : 0,
      color: NODE_COLORS[st.id],
    };
  });

  // 5) Final-status breakdown.
  const finalStatusMetrics: FinalStatusMetric[] = TERMINALS.map((t) => {
    const count = filtered.reduce((n, s) => n + (s.finalStatus === t.id ? 1 : 0), 0);
    return {
      id: t.id,
      name: t.label,
      count,
      rate: total ? count / total : 0,
      color: NODE_COLORS[t.id],
    };
  });

  // 6) Validation issues for the current (filtered) view.
  const validationIssues = buildValidationIssues(filtered);

  return {
    nodes,
    links,
    metrics: { total, stageMetrics, finalStatusMetrics },
    validationIssues,
  };
}

/* ===========================================================================
 * FILTER OPTION LISTS (for the side panel)
 * ========================================================================= */

function rankedOptions(
  values: string[],
  order?: string[],
): { value: string; label: string; count: number }[] {
  const counts = new Map<string, number>();
  for (const v of values) counts.set(v, (counts.get(v) ?? 0) + 1);
  let keys = Array.from(counts.keys());
  if (order) {
    keys.sort((a, b) => {
      const ia = order.indexOf(a);
      const ib = order.indexOf(b);
      if (ia !== -1 || ib !== -1) {
        return (ia === -1 ? Infinity : ia) - (ib === -1 ? Infinity : ib);
      }
      return counts.get(b)! - counts.get(a)!;
    });
  } else {
    keys.sort((a, b) => counts.get(b)! - counts.get(a)!);
  }
  return keys.map((k) => ({ value: k, label: k, count: counts.get(k)! }));
}

export function buildFilterOptions(students: Student[]) {
  return {
    batch: rankedOptions(
      students.map((s) => s.batch),
      ["Batch 1", "Batch 2", "Batch 3", "Batch 4", "Batch 5", "Batch 6"],
    ),
    specialization: rankedOptions(
      students.map((s) => s.specialization as string),
      ["Applied AI", "Cloud & Big Data", "Product Management", "Other / Unknown"],
    ),
    category: rankedOptions(
      students.map((s) => s.category as string),
      ["A", "B", "C", "Unknown"],
    ),
    counsellor: rankedOptions(students.map((s) => s.counsellor)),
  };
}

/** Re-exported for type-only consumers. */
export type { CategoryBand, SpecializationBucket };
