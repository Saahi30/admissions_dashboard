/**
 * FIXED CSV SCHEMA
 * ================
 * The app "knows" the exact columns and their expected types — there is NO
 * column-mapping UI. Each canonical field below maps a header cell (plus a few
 * tolerant aliases) to an internal field in the Student object.
 *
 * If your CSV uses a slightly different header, add an alias here rather than
 * asking the user to remap columns.
 */

export const COLUMNS = {
  name: "Name",
  mobile: "Mobile Number",
  email: "E-Mail",
  specialization: "Specialization",
  counsellor: "Admission Counsellor",
  batch: "PEC Batch",
  intent: "Intent",
  category: "Category",
  campusVisit: "Campus Visit",
  paid81k: "81k Paid",
  firstFeesPaid: "1st Fees Paid",
  hostelPaid: "Hostel Paid",
  hostelOccupancy: "Hostel Occupancy",
  loan: "Loan",
  status: "Status at Polaris",
} as const;

export type ColumnKey = keyof typeof COLUMNS;

/** Canonical header (alnum'd) first, then tolerant fallback aliases. */
export const ALIASES: Record<ColumnKey, string[]> = {
  name: ["name", "student", "studentname", "fullname"],
  mobile: ["mobilenumber", "mobile", "phone", "contact", "mob", "phonenumber"],
  email: ["email", "emailid", "mail", "emailaddress"],
  specialization: ["specialization", "specialisation", "program", "track", "course"],
  counsellor: ["admissioncounsellor", "counsellor", "counselor", "owner", "counsellorname"],
  batch: ["pecbatch", "batch", "cohort"],
  intent: ["intent", "intentscore", "rating", "intentlevel"],
  category: ["category", "scholarshipcategory", "meritcategory", "cat"],
  campusVisit: ["campusvisit", "visited", "campusvisitdone", "visit", "visitedcampus"],
  paid81k: ["81kpaid", "81k", "paid81k", "81000paid", "paid81kfees"],
  firstFeesPaid: ["1stfeespaid", "firstfeespaid", "1stfees", "semfeespaid", "firstinstallment"],
  hostelPaid: ["hostelpaid", "hostelfees", "hostelfeepaid"],
  hostelOccupancy: ["hosteloccupancy", "hosteloccupied", "occupancy", "hostelocc", "hostelbed"],
  loan: ["loan", "educationloan", "loantaken", "loanapplied"],
  status: ["statusatpolaris", "status", "statuspolaris", "currentstatus", "polarisstatus"],
};

export type RawRow = Record<string, unknown>;

/** alnum a header so " 81k Paid " / "81K PAID" all collapse to "81kpaid". */
function alnumKey(k: string): string {
  return k.toLowerCase().replace(/[^a-z0-9]/g, "");
}

/** Build a normalized lookup (alnum header -> trimmed value) for one row. */
export function normalizeRow(row: RawRow): Record<string, string> {
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(row)) {
    out[alnumKey(k)] = v == null ? "" : String(v).trim();
  }
  return out;
}

/** Resolve the value for a canonical column from a normalized row. */
export function pick(normRow: Record<string, string>, key: ColumnKey): string {
  const candidates = [COLUMNS[key], ...ALIASES[key]].map(alnumKey);
  for (const c of candidates) {
    if (normRow[c] !== undefined && normRow[c] !== "") return normRow[c];
  }
  return "";
}

/** Which expected headers are missing from the uploaded file's header row. */
export function findMissingHeaders(fields: string[]): string[] {
  const present = new Set(fields.map(alnumKey));
  return Object.entries(COLUMNS)
    .filter(([key]) => {
      const canonical = alnumKey(COLUMNS[key as ColumnKey]);
      // Consider a header present if the canonical name OR any alias matches.
      const all = [canonical, ...ALIASES[key as ColumnKey]].map(alnumKey);
      return !all.some((a) => present.has(a));
    })
    .map(([key]) => COLUMNS[key as ColumnKey]);
}
