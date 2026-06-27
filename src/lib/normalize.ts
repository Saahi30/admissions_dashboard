import type { CategoryBand, SpecializationBucket } from "@/types";

/**
 * Small, dependency-free normalization helpers shared between CSV parsing and
 * filtering. Everything is tolerant of casing, whitespace and "#N/A".
 */

/** Case/space-insensitive "Yes" detection for boolean-like columns. */
export function isYes(value: unknown): boolean {
  if (value == null) return false;
  const v = String(value).trim().toLowerCase();
  return v === "yes" || v === "y" || v === "true" || v === "1";
}

/** Collapse a string to lowercase alphanumeric for resilient keyword matching. */
export function alnum(value: unknown): string {
  return String(value ?? "")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

/**
 * Map a free-form "Specialization" string into one of four buckets.
 * Add keyword rules here when new program variants appear in the data.
 */
export function normalizeSpecialization(raw: unknown): SpecializationBucket {
  const s = alnum(raw);
  if (s.includes("appliedai") || s.includes("artificialintelligence")) {
    return "Applied AI";
  }
  if (s.includes("cloud") || s.includes("bigdata")) {
    return "Cloud & Big Data";
  }
  if (s.includes("productmanagement") || s.includes("product")) {
    return "Product Management";
  }
  return "Other / Unknown";
}

/** Map "Category" to A / B / C / Unknown. */
export function normalizeCategory(raw: unknown): CategoryBand {
  const s = String(raw ?? "").trim().toUpperCase();
  const first = s.charAt(0);
  if (
    (first === "A" || first === "B" || first === "C") &&
    (s.includes("CATEGORY") || s.length <= 3)
  ) {
    return first as CategoryBand;
  }
  return "Unknown";
}

/** Canonicalize "PEC Batch" to "Batch N" (handles "batch 03", "Batch3", ...). */
export function normalizeBatch(raw: unknown): string {
  const s = String(raw ?? "").trim();
  const m = s.match(/batch\s*0*([1-9]\d?)/i);
  if (m) return `Batch ${parseInt(m[1], 10)}`;
  if (/^\s*0*([1-9]\d?)\s*$/.test(s)) return `Batch ${parseInt(s.trim(), 10)}`;
  return s || "Unknown";
}

/** Normalize a counsellor name (trim + unify blanks as "Unassigned"). */
export function normalizeCounsellor(raw: unknown): string {
  const s = String(raw ?? "").trim();
  return s.length ? s : "Unassigned";
}

/** Try to coerce the "Intent" field to a 0–5 number (handles "100% Select!!"). */
export function parseIntent(raw: unknown): number | null {
  if (raw == null) return null;
  const m = String(raw).trim().match(/(\d+(?:\.\d+)?)/);
  if (!m) return null;
  const n = parseFloat(m[1]);
  if (!Number.isFinite(n)) return null;
  return Math.max(0, Math.min(5, n));
}
