import type { TerminalId } from "@/types";

/**
 * Deterministic synthetic dataset generator.
 *
 * This is used (a) as a fallback if the bundled master CSV is empty, and
 * (b) via the "Load larger demo dataset" button to show a denser Sankey.
 * Output is stable across reloads (seeded PRNG) and intentionally includes a
 * controlled number of data-integrity issues so the Data Quality panel is
 * exercised.
 */

function mulberry32(seed: number) {
  return function () {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const FIRST = [
  "Aarav", "Vivaan", "Aditya", "Ananya", "Diya", "Sai", "Rohan", "Ishaan", "Kabir",
  "Meera", "Neha", "Arjun", "Tara", "Riya", "Karan", "Pooja", "Ved", "Aisha", "Yash",
  "Sara", "Dev", "Nisha", "Aryan", "Zara", "Manav", "Kiara", "Rahul", "Sneha", "Dhruv",
  "Anika", "Pranjal", "Reyansh", "Myra", "Ayaan", "Ira", "Vihaan", "Anvi", "Advait",
  "Saanvi", "Krish",
];
const LAST = [
  "Sharma", "Verma", "Patel", "Reddy", "Nair", "Iyer", "Gupta", "Khan", "Singh",
  "Mehta", "Rao", "Das", "Joshi", "Pillai", "Bose", "Kapoor", "Malhotra", "Chowdhury",
];
const COUNSELLORS = [
  "Rathan Kumar", "Parvez Khan", "Divya Sharma", "Imran Sayyed", "Anita Rao",
];
const SPECS = [
  "Integrated B.Tech in Computer Science Engineering with Applied AI",
  "Integrated B.Tech in Computer Science Engineering with Cloud & Big Data",
  "Integrated B.Tech in Computer Science Engineering with Product Management",
  "B.Tech CSE - Applied AI",
  "Cloud & Big Data Engineering",
];
const INTENTS = ["5", "4", "3", "2", "1", "100% Select!!", "Okay if no other option!"];
const DROP_STATUSES = [
  "Follow up", "Not Interested", "Campus Visit Done", "Document Pending", "Call Back",
];

export function generateSampleCsv(count = 180): string {
  const rand = mulberry32(20240517);
  const arr = <T,>(a: T[]): T => a[Math.floor(rand() * a.length)];
  const ri = (a: number, b: number): number => a + Math.floor(rand() * (b - a + 1));
  const yes = (p: number): boolean => rand() < p;

  const header =
    "Name,Mobile Number,E-Mail,Specialization,Admission Counsellor,PEC Batch,Intent,Category,Campus Visit,81k Paid,1st Fees Paid,Hostel Paid,Hostel Occupancy,Loan,Status at Polaris";
  const lines = [header];

  for (let i = 0; i < count; i++) {
    const name = `${arr(FIRST)} ${arr(LAST)}`;
    const mobile = `${ri(7000000000, 9999999999)}/${ri(7000000000, 9999999999)}`;
    const email = `${name.toLowerCase().replace(/[^a-z]/g, "")}${ri(1000, 9999)}@gmail.com`;
    const spec = arr(SPECS);
    const counsellor = arr(COUNSELLORS);
    const batch = `Batch ${ri(1, 6)}`;
    const intent = arr(INTENTS);
    const cat = arr(["A category", "B category", "C category", "#N/A"]);
    const campusVisit = yes(0.55);

    // Pick an outcome first, then set columns consistently.
    const r = rand();
    let terminal: TerminalId;
    if (r < 0.34) terminal = "sem-fees";
    else if (r < 0.42) terminal = "81k-only";
    else if (r < 0.54) terminal = "10k-only";
    else if (r < 0.6) terminal = "refund";
    else if (r < 0.66) terminal = "peep";
    else terminal = "no-convert";

    let paid81k = "";
    let firstFees = "";
    let hostelPaid = "";
    let hostelOcc = "";
    let status = "";

    switch (terminal) {
      case "sem-fees":
        paid81k = "Yes";
        firstFees = "Yes";
        status = "Sem Fees Paid";
        if (yes(0.5)) {
          hostelPaid = "Yes";
          if (yes(0.7)) hostelOcc = "Yes";
        }
        break;
      case "81k-only":
        paid81k = "Yes";
        status = "81K Paid";
        break;
      case "10k-only":
        status = "10K Paid";
        break;
      case "refund":
        paid81k = "Yes";
        status = "Refund";
        if (yes(0.3)) firstFees = "Yes";
        break;
      case "peep":
        paid81k = yes(0.4) ? "Yes" : "";
        status = "PEEP";
        break;
      default:
        status = arr(DROP_STATUSES);
        break;
    }

    // Inject ~6% deliberate data-integrity issues for the validation panel.
    if (rand() < 0.06) {
      switch (Math.floor(rand() * 3)) {
        case 0: // 81K paid but Status never mentions 10K
          if (paid81k === "Yes") status = "Follow up";
          break;
        case 1: // 1st Fees without 81K
          firstFees = "Yes";
          paid81k = "";
          status = "Document Pending";
          break;
        case 2: // Hostel occupancy without Hostel Paid
          hostelOcc = "Yes";
          hostelPaid = "";
          break;
      }
    }

    lines.push(
      [
        name, mobile, email, spec, counsellor, batch, intent, cat,
        campusVisit ? "Yes" : "", paid81k, firstFees, hostelPaid, hostelOcc,
        yes(0.2) ? "Yes" : "No", status,
      ].join(","),
    );
  }

  return lines.join("\n");
}
