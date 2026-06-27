/**
 * Core domain types for the Polaris Admissions Sankey dashboard.
 *
 * ONE ROW = ONE STUDENT. The CSV schema is FIXED (see src/lib/csvSchema.ts),
 * so these types are the single source of truth for the parsed, typed data.
 */

/** Normalized specialization buckets (free-form strings collapse into these). */
export type SpecializationBucket =
  | "Applied AI"
  | "Cloud & Big Data"
  | "Product Management"
  | "Other / Unknown";

/** Normalized scholarship / merit category band. */
export type CategoryBand = "A" | "B" | "C" | "Unknown";

/**
 * Terminal outcome id. The assignment rules in `deriveFinalStatus` make these
 * mutually exclusive and collectively exhaustive for every student.
 */
export type TerminalId =
  | "sem-fees"
  | "refund"
  | "peep"
  | "81k-only"
  | "10k-only"
  | "no-convert";

/** Identifiers for data-quality flags attached to a student. */
export type ValidationIssueType =
  | "81k-without-10k" // Rule 1
  | "fees-without-81k" // Rule 2
  | "occupancy-without-hostel"; // extra integrity check

/**
 * Strongly-typed representation of a single CSV row.
 * Raw strings are retained for tooltips / debugging.
 */
export interface Student {
  /** Row index (0-based) — stable identity within a dataset. */
  id: number;
  name: string;
  mobile: string;
  email: string;

  // ---- Normalized categorical fields (used by filters & groupings) ----
  specializationRaw: string;
  specialization: SpecializationBucket;
  counsellorRaw: string;
  counsellor: string;
  batchRaw: string;
  batch: string;
  categoryRaw: string;
  category: CategoryBand;

  intentRaw: string;
  intentNumeric: number | null;

  loanRaw: string;
  statusRaw: string;

  // ---- Derived funnel-stage flags (true => student reached that stage) ----
  campusVisit: boolean;
  paid10k: boolean;
  paid81k: boolean;
  firstFeesPaid: boolean;
  hostelPaid: boolean;
  /** Combined node: 1st Fees Paid OR Hostel Paid. */
  hostelFeesStage: boolean;
  hostelOccupied: boolean;

  // ---- Sub-flags derived purely from "Status at Polaris" (for validation) ----
  statusHas10K: boolean;
  statusHas81K: boolean;
  statusSemFees: boolean;

  /** Exactly one terminal outcome. */
  finalStatus: TerminalId;

  /** Data-quality issue ids that apply to this student. */
  issues: ValidationIssueType[];
}

// ----------------------------------------------------------------------------
// Funnel graph model (output of `buildFunnelGraph`)
// ----------------------------------------------------------------------------

export interface FunnelNode {
  id: string;
  name: string;
  /** Horizontal column (0 = root, 6 = terminals). Drives Sankey alignment. */
  layer: number;
  color: string;
}

export interface FunnelLink {
  sourceId: string;
  targetId: string;
  value: number;
}

export interface ValidationIssue {
  type: ValidationIssueType;
  title: string;
  description: string;
  count: number;
  sampleStudentIds: number[];
  sampleNames: string[];
}

export interface StageMetric {
  id: string;
  name: string;
  count: number;
  rate: number; // fraction of total students
  color: string;
}

export interface FinalStatusMetric {
  id: TerminalId;
  name: string;
  count: number;
  rate: number;
  color: string;
}

export interface Metrics {
  total: number;
  stageMetrics: StageMetric[];
  finalStatusMetrics: FinalStatusMetric[];
}

export interface FunnelGraph {
  nodes: FunnelNode[];
  links: FunnelLink[];
  metrics: Metrics;
  validationIssues: ValidationIssue[];
}

// ----------------------------------------------------------------------------
// Filters
// ----------------------------------------------------------------------------

export interface Filters {
  /** Empty set == "All" for that dimension. */
  batch: Set<string>;
  specialization: Set<SpecializationBucket>;
  category: Set<CategoryBand>;
  counsellor: Set<string>;
}

export interface FilterOption {
  value: string;
  label: string;
  count: number;
}

/** Where the active dataset came from. */
export type DataSource = "master" | "sample" | "upload";
