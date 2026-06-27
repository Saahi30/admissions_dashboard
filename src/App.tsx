import { useEffect, useMemo, useRef, useState } from "react";
import type { Filters as FiltersType } from "@/types";
import { buildFilterOptions, buildFunnelGraph } from "@/lib/funnel";
import { loadMasterData } from "@/lib/loadData";
import { parseCsv } from "@/lib/parseCsv";
import { generateSampleCsv } from "@/lib/sampleData";
import {
  fetchRemotePayload,
  getDefaultPayload,
  getUploaderName,
  pushRemotePayload,
  subscribeLocalBroadcast,
  type LiveSyncPayload,
} from "@/lib/liveSync";
import SankeyDiagram from "@/components/SankeyDiagram";
import Filters from "@/components/Filters";
import MetricsPanel from "@/components/MetricsPanel";
import FinalStatusBreakdown from "@/components/FinalStatusBreakdown";
import DataQuality from "@/components/DataQuality";
import DataMenu from "@/components/DataMenu";
import LiveSyncModal from "@/components/LiveSyncModal";
import ViewSwitcher, { type ViewType } from "@/components/ViewSwitcher";
import FunnelBars from "@/components/views/FunnelBars";
import FlowMatrix from "@/components/views/FlowMatrix";
import StatusTreemap from "@/components/views/StatusTreemap";

type Dim = "batch" | "specialization" | "category" | "counsellor";

const EMPTY_FILTERS: FiltersType = {
  batch: new Set<string>(),
  specialization: new Set(),
  category: new Set(),
  counsellor: new Set<string>(),
};

function freshFilters(): FiltersType {
  return {
    batch: new Set<string>(),
    specialization: new Set(),
    category: new Set(),
    counsellor: new Set<string>(),
  };
}

export default function App() {
  // Bundled master CSV is parsed synchronously on first render (it's inlined).
  const initial = useMemo(() => loadMasterData(), []);
  const [data, setData] = useState(initial);
  const [filters, setFilters] = useState<FiltersType>(EMPTY_FILTERS);
  const [view, setView] = useState<ViewType>("sankey");
  const [uploading, setUploading] = useState(false);
  const [uploadError, setUploadError] = useState<string | null>(null);

  // Realtime live cloud sync state
  const [syncPayload, setSyncPayload] = useState<LiveSyncPayload>(getDefaultPayload());
  const [syncModalOpen, setSyncModalOpen] = useState(false);
  const [lastSyncBanner, setLastSyncBanner] = useState<string | null>(null);
  const lastUpdatedAtRef = useRef(Date.now());

  const students = data.students;

  const options = useMemo(() => buildFilterOptions(students), [students]);
  const graph = useMemo(() => buildFunnelGraph(students, filters), [students, filters]);

  const filteredCount = graph.metrics.total;

  // Realtime cloud polling & multi-tab subscription
  useEffect(() => {
    let mounted = true;

    const checkRemote = async () => {
      const remote = await fetchRemotePayload();
      if (remote && remote.updatedAt > lastUpdatedAtRef.current) {
        lastUpdatedAtRef.current = remote.updatedAt;
        if (mounted) {
          setSyncPayload(remote);
          if (remote.csvText) {
            const parsed = parseCsv(remote.csvText);
            if (parsed.students.length > 0) {
              setData({ ...parsed, source: "upload" });
              setFilters(freshFilters());
              if (remote.updatedBy !== "Master Dataset") {
                setLastSyncBanner(
                  `⚡ Realtime Sync: New CSV file ('${remote.filename}') uploaded by ${
                    remote.updatedBy || "Admission Team"
                  }`,
                );
              }
            }
          }
        }
      }
    };

    // Check immediately on load, then poll every 3.5 seconds
    checkRemote();
    const timer = setInterval(checkRemote, 3500);

    const unsub = subscribeLocalBroadcast((remote) => {
      if (remote && remote.updatedAt > lastUpdatedAtRef.current) {
        lastUpdatedAtRef.current = remote.updatedAt;
        setSyncPayload(remote);
        if (remote.csvText) {
          const parsed = parseCsv(remote.csvText);
          if (parsed.students.length > 0) {
            setData({ ...parsed, source: "upload" });
            setFilters(freshFilters());
            setLastSyncBanner(
              `⚡ Instant multi-tab sync: '${remote.filename}' uploaded by ${
                remote.updatedBy || "Admission Team"
              }`,
            );
          }
        }
      }
    });

    return () => {
      mounted = false;
      clearInterval(timer);
      unsub();
    };
  }, []);

  const toggle = (dim: Dim, value: string) => {
    setFilters((prev) => {
      const next = new Set(prev[dim] as Set<string>);
      if (next.has(value)) next.delete(value);
      else next.add(value);
      return { ...prev, [dim]: next };
    });
  };

  const clearDim = (dim: Dim) => {
    setFilters((prev) => ({ ...prev, [dim]: new Set<string>() }));
  };

  const handleFile = async (file: File) => {
    setUploading(true);
    setUploadError(null);
    try {
      const text = await file.text();
      const parsed = parseCsv(text);
      if (parsed.students.length === 0) {
        setUploadError("The uploaded CSV contained no valid rows.");
      } else {
        setData({ ...parsed, source: "upload" });
        setFilters(freshFilters());

        const newPayload: LiveSyncPayload = {
          version: Date.now(),
          csvText: text,
          updatedAt: Date.now(),
          updatedBy: getUploaderName(),
          filename: file.name,
        };
        lastUpdatedAtRef.current = newPayload.updatedAt;
        setSyncPayload(newPayload);
        await pushRemotePayload(newPayload);
        setLastSyncBanner(
          `☁️ '${file.name}' uploaded and synchronized to live cloud room for everyone!`,
        );
      }
    } catch (e) {
      setUploadError(e instanceof Error ? e.message : "Failed to read the file.");
    } finally {
      setUploading(false);
    }
  };

  const loadSample = () => {
    setData({ ...parseCsv(generateSampleCsv()), source: "sample" });
    setFilters(freshFilters());
    setUploadError(null);
  };

  const resetToMaster = async () => {
    const defaultData = loadMasterData();
    setData(defaultData);
    setFilters(freshFilters());
    setUploadError(null);

    const defaultPayload = getDefaultPayload();
    defaultPayload.updatedAt = Date.now();
    defaultPayload.updatedBy = getUploaderName() + " (Reset to Master)";
    lastUpdatedAtRef.current = defaultPayload.updatedAt;
    setSyncPayload(defaultPayload);
    await pushRemotePayload(defaultPayload);
    setLastSyncBanner("🔄 Room reset to Master CSV dataset for everyone.");
  };

  const hasNotices =
    data.headerMissing.length > 0 || !!uploadError || data.errors.length > 0;

  return (
    <div className="min-h-screen text-neutral-900">
      {/* Header — slim, minimal */}
      <header className="sticky top-0 z-30 border-b border-neutral-200/80 bg-[#fafafa]/80 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1560px] flex-wrap items-center gap-3 px-5 py-3 sm:px-8">
          <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-neutral-900 text-white">
            <svg className="h-[18px] w-[18px]" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <path d="M3 3v18h18" />
              <path d="M7 14l3-3 3 3 5-6" />
            </svg>
          </div>
          <div className="min-w-0">
            <h1 className="truncate text-[15px] font-semibold leading-tight tracking-tight text-neutral-900">
              Polaris Admissions
            </h1>
            <p className="hidden text-[11px] text-neutral-400 sm:block">
              Funnel analytics · lead to enrolment
            </p>
          </div>

          <div className="ml-auto flex items-center gap-2 sm:gap-3">
            <button
              onClick={() => setSyncModalOpen(true)}
              className="group inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50/90 py-1.5 px-3 text-xs font-semibold text-emerald-700 transition hover:bg-emerald-100/90 cursor-pointer shadow-xs"
            >
              <span className="relative flex h-2 w-2">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-2 w-2 rounded-full bg-emerald-500"></span>
              </span>
              <span>Live Cloud Sync</span>
              <span className="hidden md:inline text-emerald-600 font-normal">
                · {syncPayload.filename || "Active"}
              </span>
            </button>

            <DataMenu
              source={data.source}
              rows={students.length}
              uploading={uploading}
              onUpload={handleFile}
              onDemo={loadSample}
              onResetMaster={resetToMaster}
            />
          </div>
        </div>
      </header>

      <LiveSyncModal
        open={syncModalOpen}
        onClose={() => setSyncModalOpen(false)}
        payload={syncPayload}
        uploading={uploading}
        onUploadFile={handleFile}
        onResetMaster={resetToMaster}
      />

      <main className="mx-auto max-w-[1560px] space-y-5 px-5 py-6 sm:px-8">
        {/* Live sync banner alert */}
        {lastSyncBanner && (
          <div className="flex items-center justify-between gap-3 rounded-xl border border-emerald-200/80 bg-emerald-50 px-4 py-3 text-[13px] text-emerald-800 shadow-xs fade-in">
            <div className="flex items-center gap-2.5 min-w-0">
              <span className="h-2 w-2 shrink-0 rounded-full bg-emerald-500 animate-pulse" />
              <span className="truncate font-medium">{lastSyncBanner}</span>
            </div>
            <button
              onClick={() => setLastSyncBanner(null)}
              className="shrink-0 text-xs font-semibold text-emerald-700 hover:text-emerald-950 underline cursor-pointer"
            >
              Dismiss
            </button>
          </div>
        )}

        {/* Notices */}
        {hasNotices && (
          <div className="space-y-2">
            {data.headerMissing.length > 0 && (
              <Notice tone="amber" title="Some expected columns weren't found">
                Missing: {data.headerMissing.join(", ")}. Tolerant aliases were used where possible;
                remaining values were treated as blank.
              </Notice>
            )}
            {uploadError && (
              <Notice tone="red" title="Upload problem">
                {uploadError}
              </Notice>
            )}
            {data.errors.length > 0 && (
              <Notice tone="neutral" title={`${data.errors.length} row(s) skipped`}>
                First issue at row {data.errors[0].row}: {data.errors[0].message}.
              </Notice>
            )}
          </div>
        )}

        {/* KPIs */}
        <MetricsPanel metrics={graph.metrics} />

        {/* Body: filters + diagram */}
        <div className="flex flex-col gap-5 xl:flex-row">
          <aside className="w-full shrink-0 xl:w-[268px]">
            <div className="xl:sticky xl:top-[76px]">
              <Filters
                filters={filters}
                options={options}
                filteredCount={filteredCount}
                totalCount={students.length}
                onToggle={toggle}
                onClear={clearDim}
                onResetAll={() => setFilters(freshFilters())}
              />
            </div>
          </aside>

          <section className="min-w-0 flex-1 space-y-5">
            <div className="surface p-4 sm:p-5">
              <div className="mb-4 border-b border-neutral-100 pb-4">
                <ViewSwitcher value={view} onChange={setView} />
              </div>
              <div className="fade-in" key={view}>
                {view === "sankey" && <SankeyDiagram graph={graph} total={graph.metrics.total} />}
                {view === "funnel" && <FunnelBars metrics={graph.metrics} />}
                {view === "matrix" && <FlowMatrix graph={graph} />}
                {view === "treemap" && <StatusTreemap metrics={graph.metrics} />}
              </div>
            </div>

            <div className="grid gap-5 lg:grid-cols-2">
              <FinalStatusBreakdown metrics={graph.metrics} />
              <DataQuality issues={graph.validationIssues} total={graph.metrics.total} />
            </div>
          </section>
        </div>

        <footer className="border-t border-neutral-200/70 pt-5 text-[11px] leading-relaxed text-neutral-400">
          <p className="max-w-3xl">
            <span className="font-medium text-neutral-500">Update data for everyone:</span> replace{" "}
            <code className="rounded bg-neutral-200/70 px-1 py-0.5 text-neutral-600">src/data/master.csv</code>{" "}
            (same headers) and redeploy — the CSV is bundled into the build, so every visitor sees the latest data
            on load. See{" "}
            <code className="rounded bg-neutral-200/70 px-1 py-0.5 text-neutral-600">src/lib/loadData.ts</code>{" "}
            to switch to a live backend.
          </p>
        </footer>
      </main>
    </div>
  );
}

/* Minimal inline notice banner. */
function Notice({
  tone,
  title,
  children,
}: {
  tone: "amber" | "red" | "neutral";
  title: string;
  children: React.ReactNode;
}) {
  const styles = {
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    red: "border-red-200 bg-red-50 text-red-700",
    neutral: "border-neutral-200 bg-white text-neutral-600",
  }[tone];
  const dot = {
    amber: "bg-amber-500",
    red: "bg-red-500",
    neutral: "bg-neutral-400",
  }[tone];
  return (
    <div className={`flex items-start gap-2.5 rounded-xl border px-4 py-2.5 text-[13px] ${styles}`}>
      <span className={`mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full ${dot}`} />
      <p>
        <span className="font-semibold">{title}.</span> <span className="opacity-90">{children}</span>
      </p>
    </div>
  );
}
