import { useEffect, useRef, useState } from "react";
import type { DataSource } from "@/types";

interface Props {
  source: DataSource;
  rows: number;
  uploading: boolean;
  onUpload: (file: File) => void;
  onDemo: () => void;
  onResetMaster: () => void;
}

const META: Record<DataSource, { label: string; dot: string }> = {
  master: { label: "Master CSV", dot: "bg-emerald-500" },
  sample: { label: "Demo data", dot: "bg-amber-500" },
  upload: { label: "Uploaded file", dot: "bg-sky-500" },
};

/**
 * Compact data-source control. Shows the active source as a pill; clicking opens
 * a minimal menu with upload / demo / reset actions. Keeps the header clean.
 */
export default function DataMenu({
  source,
  rows,
  uploading,
  onUpload,
  onDemo,
  onResetMaster,
}: Props) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const meta = META[source];

  useEffect(() => {
    if (!open) return;
    const onDoc = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    document.addEventListener("mousedown", onDoc);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDoc);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const Item = ({
    onClick,
    children,
    icon,
  }: {
    onClick: () => void;
    children: React.ReactNode;
    icon: React.ReactNode;
  }) => (
    <button
      onClick={() => {
        onClick();
        setOpen(false);
      }}
      className="flex w-full items-center gap-2.5 rounded-lg px-2.5 py-2 text-left text-sm text-neutral-700 transition hover:bg-neutral-100"
    >
      <span className="h-4 w-4 text-neutral-400">{icon}</span>
      {children}
    </button>
  );

  return (
    <div className="relative" ref={ref}>
      <input
        ref={fileRef}
        type="file"
        accept=".csv,text/csv"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onUpload(f);
          e.target.value = "";
        }}
      />

      <button
        onClick={() => setOpen((o) => !o)}
        className="group flex items-center gap-2 rounded-full border border-neutral-200 bg-white py-1.5 pl-2.5 pr-2 text-sm transition hover:border-neutral-300"
      >
        <span className={`h-1.5 w-1.5 rounded-full ${meta.dot}`} />
        <span className="font-medium text-neutral-700">{meta.label}</span>
        <span className="hidden text-xs text-neutral-400 sm:inline">{rows} rows</span>
        <svg
          className={`h-3.5 w-3.5 text-neutral-400 transition-transform ${open ? "rotate-180" : ""}`}
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="pop-in absolute right-0 z-40 mt-2 w-60 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-lg shadow-neutral-900/5">
          <p className="px-2.5 pb-1.5 pt-1 eyebrow">Data source</p>
          <Item
            onClick={() => fileRef.current?.click()}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
            }
          >
            {uploading ? "Parsing…" : "Upload CSV…"}
          </Item>
          <Item
            onClick={onDemo}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 3v18h18" />
                <rect x="7" y="10" width="3" height="7" />
                <rect x="12" y="6" width="3" height="11" />
                <rect x="17" y="13" width="3" height="4" />
              </svg>
            }
          >
            Load demo dataset
          </Item>
          <div className="my-1 h-px bg-neutral-100" />
          <Item
            onClick={onResetMaster}
            icon={
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M3 12a9 9 0 1 0 3-6.7L3 8" />
                <path d="M3 3v5h5" />
              </svg>
            }
          >
            Reset to master CSV
          </Item>
        </div>
      )}
    </div>
  );
}
