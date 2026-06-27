import Papa from "papaparse";
import type { Student } from "@/types";
import {
  COLUMNS,
  type ColumnKey,
  type RawRow,
  findMissingHeaders,
  normalizeRow,
  pick,
} from "@/lib/csvSchema";
import {
  isYes,
  normalizeBatch,
  normalizeCategory,
  normalizeCounsellor,
  normalizeSpecialization,
  parseIntent,
} from "@/lib/normalize";
import { computeStudentStages, type RawStageInput } from "@/lib/funnel";

export interface ParseResult {
  students: Student[];
  /** Row-level parse errors (row numbers are 1-based including header). */
  errors: { row: number; message: string }[];
  /** Expected schema headers that were NOT found in the file. */
  headerMissing: string[];
  /** Total non-empty rows encountered. */
  rowCount: number;
}

/**
 * Parse a CSV string into typed Student[].
 *
 * Column mapping happens via `pick()` (see csvSchema.ts) using the FIXED
 * schema. Type coercion uses the normalize helpers; funnel flags come from
 * `computeStudentStages()`.
 */
export function parseCsv(text: string): ParseResult {
  const parsed = Papa.parse<RawRow>(text, {
    header: true,
    skipEmptyLines: "greedy",
    transformHeader: (h) => h.trim(),
  });

  const fields = parsed.meta.fields ?? [];
  const headerMissing = findMissingHeaders(fields);

  const students: Student[] = [];
  const errors: ParseResult["errors"] = [];

  const rows = (parsed.data as RawRow[]).filter(
    (r) => r && typeof r === "object" && Object.keys(r).length > 0,
  );

  rows.forEach((rawRow, idx) => {
    try {
      const norm = normalizeRow(rawRow);

      const name = pick(norm, "name");
      const email = pick(norm, "email");
      const mobile = pick(norm, "mobile");
      const statusRaw = pick(norm, "status");

      // Skip effectively-blank rows (trailing commas, etc.).
      if (!name && !email && !mobile && !statusRaw) return;

      const rawInput: RawStageInput = {
        statusRaw,
        paid81kCol: isYes(pick(norm, "paid81k")),
        firstFeesCol: isYes(pick(norm, "firstFeesPaid")),
        hostelPaidCol: isYes(pick(norm, "hostelPaid")),
        hostelOccCol: isYes(pick(norm, "hostelOccupancy")),
        campusVisitCol: isYes(pick(norm, "campusVisit")),
      };
      const stages = computeStudentStages(rawInput);

      const student: Student = {
        id: idx,
        name,
        mobile,
        email,
        specializationRaw: pick(norm, "specialization"),
        specialization: normalizeSpecialization(pick(norm, "specialization")),
        counsellorRaw: pick(norm, "counsellor"),
        counsellor: normalizeCounsellor(pick(norm, "counsellor")),
        batchRaw: pick(norm, "batch"),
        batch: normalizeBatch(pick(norm, "batch")),
        categoryRaw: pick(norm, "category"),
        category: normalizeCategory(pick(norm, "category")),
        intentRaw: pick(norm, "intent"),
        intentNumeric: parseIntent(pick(norm, "intent")),
        loanRaw: pick(norm, "loan"),
        statusRaw,
        ...stages,
      };
      students.push(student);
    } catch (e) {
      errors.push({
        row: idx + 2, // +2: 1-based, plus the header row
        message: e instanceof Error ? e.message : String(e),
      });
    }
  });

  return { students, errors, headerMissing, rowCount: rows.length };
}

/** Human-readable list of the expected columns (for the empty-state UI). */
export function expectedColumns(): string[] {
  return Object.values(COLUMNS) as string[];
}

/** Convenience: type-safe keys for iterating the schema. */
export function columnKeys(): ColumnKey[] {
  return Object.keys(COLUMNS) as ColumnKey[];
}
