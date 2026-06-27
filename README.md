# Polaris Admissions — Funnel & Sankey Dashboard

A production-grade, single-page React + TypeScript app that reads a **fixed-schema**
admissions CSV and renders an interactive **Sankey diagram** of the student funnel
(lead → campus visit → 10K → 81K → Hostel/1st Fees → Hostel Occupancy → final status),
with KPI metrics, multi-select filters, and a data-quality / validation panel.

There is **no column-mapping UI** — the app already knows the schema
(see `src/lib/csvSchema.ts`).

---

## Quick start

```bash
npm install
npm run dev      # local dev
npm run build    # production build → dist/index.html (single, self-contained file)
```

The production build inlines **everything** (JS, CSS, and the master CSV) into a
single `dist/index.html`, so it can be served from any static host.

---

## Where does the data come from? How do I update it for everyone?

The authoritative dataset is **`src/data/master.csv`**. It is imported as a raw
string (`src/lib/loadData.ts` → `import masterCsv from "../data/master.csv?raw"`)
and bundled into the build.

## Realtime Shared Cloud Sync (Live Multi-User CSV Uploads)

When any user uploads a new CSV file (via the **Live Cloud Sync** modal or **Upload CSV** button), the dataset is validated, parsed, and automatically pushed to a shared real-time cloud room (powered by CORS JSONBlob storage and cross-tab `BroadcastChannel`).

**How it works:**
1. **Live Room Polling:** Every visitor's dashboard automatically polls the shared cloud room (every 3.5 seconds) in the background.
2. **Instant Dashboard State Change:** When a new CSV file is uploaded by anyone, every connected client detects the new version timestamp and dynamically updates their dashboard state, diagrams, conversion KPI metrics, and filter counts.
3. **Notification Toast:** A subtle dismissible banner appears at the top of the dashboard whenever a teammate uploads a new dataset (`"⚡ Realtime Sync: New CSV file ('students_2026.csv') uploaded by Sarah"`).
4. **Shareable Room Link:** You can click the **Live Cloud Sync** button in the header to copy a shareable link (`https://yoursite.vercel.app/?room=...`). Anyone visiting this link joins the exact same live dashboard room.
5. **Attach Your Name / Role:** You can configure your name (e.g. `Pranjal — Admission Counsellor`) so your teammates know who uploaded the latest admissions file.

**To update the initial bundled fallback dataset:**
1. Replace `src/data/master.csv` with your file (keep the same 15 headers).
2. `npm run build` and redeploy `dist/index.html`.

**Want live updates without a redeploy?** Replace the body of `loadMasterData()` in
`src/lib/loadData.ts` with a `fetch()` to your backend / Supabase / S3 URL that
serves the master CSV. Everything downstream (`parseCsv → Student[] → buildFunnelGraph`)
stays identical. (A backend isn't required for the default static deployment.)

**Ad-hoc exploration:** the **Upload CSV** button parses any file in the browser
(per-session only). The **Demo dataset** button loads a larger synthetic dataset.

---

## CSV schema (fixed)

One row = one student. Exact headers:

`Name`, `Mobile Number`, `E-Mail`, `Specialization`, `Admission Counsellor`,
`PEC Batch`, `Intent`, `Category`, `Campus Visit`, `81k Paid`, `1st Fees Paid`,
`Hostel Paid`, `Hostel Occupancy`, `Loan`, `Status at Polaris`

Header matching is tolerant (trim + case-insensitive + alias fallback) via
`ALIASES` in `src/lib/csvSchema.ts`, but the canonical names above are expected.

---

## Architecture

```
src/
  data/master.csv            ← the bundled "production" dataset (replace this)
  lib/
    csvSchema.ts             ← FIXED column map + header resolver (no mapping UI)
    normalize.ts             ← Yes-detection, specialization/category/batch buckets
    parseCsv.ts              ← Papaparse → strongly-typed Student[]
    funnel.ts                ← ★ stage derivation, path building, metrics, validation
    loadData.ts              ← loads master CSV (?raw) / parses uploads
    sampleData.ts            ← deterministic synthetic dataset (fallback / demo)
    colors.ts                ← node + accent palette
  components/
    SankeyDiagram.tsx        ← d3-sankey layout, zoom/pan, hover tooltips, gradients
    Filters.tsx              ← Batch / Specialization / Category / Counsellor
    MetricsPanel.tsx         ← KPI cards (total + per-stage count & conversion)
    FinalStatusBreakdown.tsx ← terminal-outcome composition
    DataQuality.tsx          ← validation warnings + sample students
    FileUpload.tsx           ← local CSV upload
  types.ts                   ← shared domain types
  App.tsx                    ← state, layout, orchestration
```

### The pure build function

`buildFunnelGraph(students, filters)` (in `src/lib/funnel.ts`) returns
`{ nodes, links, metrics, validationIssues }` and is recomputed via `useMemo`
whenever the data or filters change.

### Visualization types (chart switcher)

The same `FunnelGraph` powers four interchangeable representations, selectable
via `ViewSwitcher` (`src/components/ViewSwitcher.tsx`). All respond live to the
filters:

- **Sankey** (`SankeyDiagram.tsx`) — full student flow across every stage, with
  zoom/pan and hover tooltips.
- **Funnel bars** (`views/FunnelBars.tsx`) — one bar per stage with absolute
  count, % of total, and step-to-step conversion / drop-off.
- **Flow matrix** (`views/FlowMatrix.tsx`) — a heatmap grid of direct
  source→target transition counts (with row/column totals).
- **Outcome treemap** (`views/StatusTreemap.tsx`) — final-status composition
  where rectangle area ∝ student count.

To add another view: create a component that consumes `graph` / `graph.metrics`,
add an entry to `VIEW_OPTIONS`, and render it in the switch in `App.tsx`.

---

## How the funnel is derived (per student)

`computeStudentStages()` (`src/lib/funnel.ts`) turns raw column values into stage
booleans:

| Stage | Reached when |
|---|---|
| Campus Visit | `Campus Visit == "Yes"` |
| 10K Paid | Status mentions "10K" **or** 81K paid (81K ⇒ 10K) |
| 81K Paid | `81k Paid == "Yes"` **or** Status mentions "81K" |
| Hostel / 1st Fees | `1st Fees Paid == "Yes"`/Status "Sem Fees" **or** `Hostel Paid == "Yes"` |
| Hostel Occupancy | `Hostel Occupancy == "Yes"` |

Each student's path is the ordered list of reached nodes (canonical layer order,
no duplicates / no backwards jumps) terminated by exactly one terminal outcome:

`Sem Fees Paid` › `Refund` › `PEEP` › `81K Stage Only` › `10K Stage Only` › `Did Not Convert`

Consecutive path pairs become `(source, target)` edges of value 1; identical edges
are summed into the Sankey links.

### Validation (non-blocking warnings)

- **Rule 1** — 81K paid but the Status reflects *no* payment stage at all
  (not 10K / 81K / Sem Fees / Refund / PEEP). Refined from the literal "no 10K
  mention" so it doesn't false-positive on every paying student (whose status is
  e.g. "81K Paid" or "Sem Fees Paid").
- **Rule 2** — `1st Fees Paid` / `Hostel Paid` marked but 81K never reached.
- **Extra** — `Hostel Occupancy == Yes` without `Hostel Paid`.

Issues are surfaced in the **Data Quality** panel (with sample student names) and
never block rendering — the closest reasonable path is always drawn.

---

## Adding / changing / removing Sankey stages

All stage definitions live in **`src/lib/funnel.ts`**:

- **`PIPELINE_STAGES`** — the left-to-right stages. Add an entry with the next
  `layer`, a `reached(student)` predicate, and a colour in `src/lib/colors.ts`.
- **`TERMINALS`** — the terminal outcome nodes (share the rightmost layer).
- **`deriveFinalStatus`** / **`computeStudentStages`** — the derivation rules.

The `buildPath()` helper walks `PIPELINE_STAGES` in `layer` order, so the Sankey
columns and metrics update automatically when you edit that array.
