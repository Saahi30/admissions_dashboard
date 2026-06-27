import masterCsv from "../data/master.csv?raw";
import { parseCsv, type ParseResult } from "@/lib/parseCsv";
import { generateSampleCsv } from "@/lib/sampleData";
import type { DataSource } from "@/types";

export interface LoadedData extends ParseResult {
  source: DataSource;
}

/**
 * Load the bundled "master" dataset.
 *
 * ─────────────────────────────────────────────────────────────────────────
 * HOW TO UPDATE THE DATA EVERYONE SEES (static / single-file deploy)
 * ─────────────────────────────────────────────────────────────────────────
 * The authoritative CSV lives at  src/data/master.csv  and is imported here as
 * a raw string via Vite's `?raw` suffix. Because the production build inlines
 * everything into a single index.html (see vite.config → viteSingleFile), the
 * CSV content is baked into the bundle.
 *
 *   1. Replace  src/data/master.csv  with your new file (keep the same headers).
 *   2. Rebuild & redeploy (npm run build).
 *   3. Every visitor now sees the updated data on load — no re-upload needed.
 *
 * WANT LIVE UPDATES WITHOUT A REDEPLOY?
 *   Swap the body of this function to `fetch()` from a backend/Supabase/S3 URL
 *   that serves your master CSV, and make it async. Everything downstream
 *   (parseCsv → Student[] → buildFunnelGraph) stays identical.
 * ─────────────────────────────────────────────────────────────────────────
 */
export function loadMasterData(): LoadedData {
  try {
    const result = parseCsv(masterCsv);
    if (result.students.length === 0) {
      // Fallback so the app is never empty during local dev / preview.
      return { ...parseCsv(generateSampleCsv()), source: "sample" };
    }
    return { ...result, source: "master" };
  } catch {
    return { ...parseCsv(generateSampleCsv()), source: "sample" };
  }
}

/** Parse a user-uploaded CSV file in the browser (per-session, not shared). */
export function parseUploadedFile(file: File): Promise<LoadedData> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve({ ...parseCsv(String(reader.result ?? "")), source: "upload" });
    reader.onerror = () => reject(reader.error);
    reader.readAsText(file);
  });
}
