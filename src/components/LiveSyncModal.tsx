import { useEffect, useRef, useState } from "react";
import type { LiveSyncPayload } from "@/lib/liveSync";
import { getShareableRoomUrl, getUploaderName, setUploaderName } from "@/lib/liveSync";

interface Props {
  open: boolean;
  onClose: () => void;
  payload: LiveSyncPayload;
  uploading: boolean;
  onUploadFile: (file: File) => void;
  onResetMaster: () => void;
}

function timeAgo(ms: number): string {
  if (!ms) return "Just now";
  const sec = Math.floor((Date.now() - ms) / 1000);
  if (sec < 15) return "Just now";
  if (sec < 60) return `${sec} seconds ago`;
  const min = Math.floor(sec / 60);
  if (min < 60) return `${min} minute${min === 1 ? "" : "s"} ago`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} hour${hr === 1 ? "" : "s"} ago`;
  const d = Math.floor(hr / 24);
  return `${d} day${d === 1 ? "" : "s"} ago`;
}

export default function LiveSyncModal({
  open,
  onClose,
  payload,
  uploading,
  onUploadFile,
  onResetMaster,
}: Props) {
  const [copied, setCopied] = useState(false);
  const [name, setName] = useState("");
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setName(getUploaderName());
    }
  }, [open]);

  if (!open) return null;

  const handleCopy = () => {
    navigator.clipboard.writeText(getShareableRoomUrl());
    setCopied(true);
    setTimeout(() => setCopied(false), 2500);
  };

  const handleNameChange = (val: string) => {
    setName(val);
    setUploaderName(val);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-neutral-900/40 backdrop-blur-xs transition-opacity"
        onClick={onClose}
      />

      {/* Modal Card */}
      <div className="pop-in relative w-full max-w-lg rounded-2xl border border-neutral-200/80 bg-white p-6 shadow-2xl shadow-neutral-900/10 sm:p-8">
        <div className="flex items-start justify-between gap-4">
          <div>
            <div className="flex items-center gap-2">
              <span className="relative flex h-2.5 w-2.5">
                <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-emerald-400 opacity-75"></span>
                <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-emerald-500"></span>
              </span>
              <h2 className="text-base font-semibold text-neutral-900">Realtime Cloud Sync</h2>
            </div>
            <p className="mt-1 text-xs text-neutral-500">
              When anyone uploads a CSV, the dashboard state updates automatically for everyone.
            </p>
          </div>
          <button
            onClick={onClose}
            className="rounded-lg p-1.5 text-neutral-400 transition hover:bg-neutral-100 hover:text-neutral-700"
          >
            <svg className="h-5 w-5" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2} strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>

        {/* Live Room Status Box */}
        <div className="mt-6 rounded-xl border border-neutral-200/80 bg-neutral-50 p-4 space-y-3">
          <div className="flex items-center justify-between text-xs">
            <span className="font-medium text-neutral-500">Live Status</span>
            <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-600">
              🟢 Active & Polling (every 3.5s)
            </span>
          </div>
          <div className="h-px bg-neutral-200/60" />
          <div className="grid grid-cols-2 gap-3 text-xs">
            <div>
              <span className="block text-neutral-400">Current Dataset</span>
              <span className="font-semibold text-neutral-800 truncate block mt-0.5" title={payload.filename}>
                📄 {payload.filename}
              </span>
            </div>
            <div>
              <span className="block text-neutral-400">Last Uploaded</span>
              <span className="font-semibold text-neutral-800 block mt-0.5">
                {timeAgo(payload.updatedAt)}
              </span>
            </div>
          </div>
          <div className="text-[11px] text-neutral-500 bg-white/80 rounded-lg p-2.5 border border-neutral-200/60">
            Updated by <span className="font-semibold text-neutral-800">{payload.updatedBy || "Admission Team"}</span>
          </div>
        </div>

        {/* Uploader Name Setting */}
        <div className="mt-6">
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Your Name / Role (attached to upload logs)
          </label>
          <input
            type="text"
            value={name}
            placeholder="e.g. Pranjal — Admission Counsellor"
            onChange={(e) => handleNameChange(e.target.value)}
            className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3.5 py-2 text-sm text-neutral-800 placeholder-neutral-400 focus:border-neutral-900 focus:outline-hidden"
          />
        </div>

        {/* Share Link */}
        <div className="mt-5">
          <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400">
            Share Live Room Link
          </label>
          <div className="mt-1.5 flex gap-2">
            <input
              type="text"
              readOnly
              value={getShareableRoomUrl()}
              className="flex-1 truncate rounded-xl border border-neutral-200 bg-neutral-50 px-3.5 py-2 text-xs text-neutral-600 focus:outline-hidden tabular-nums"
            />
            <button
              onClick={handleCopy}
              className="shrink-0 inline-flex items-center gap-1.5 rounded-xl bg-neutral-900 px-4 py-2 text-xs font-semibold text-white transition hover:bg-neutral-800"
            >
              {copied ? "✓ Copied" : "Copy Link"}
            </button>
          </div>
        </div>

        {/* Upload Action */}
        <div className="mt-8 border-t border-neutral-100 pt-6">
          <input
            ref={fileRef}
            type="file"
            accept=".csv,text/csv"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                onUploadFile(f);
                onClose();
              }
              e.target.value = "";
            }}
          />
          <div className="flex flex-col sm:flex-row gap-3">
            <button
              disabled={uploading}
              onClick={() => fileRef.current?.click()}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white shadow-sm transition hover:bg-emerald-700 disabled:opacity-60"
            >
              <svg className="h-4 w-4" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round">
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="17 8 12 3 7 8" />
                <line x1="12" y1="3" x2="12" y2="15" />
              </svg>
              {uploading ? "Uploading & Syncing…" : "Upload New CSV to Room"}
            </button>
            <button
              onClick={() => {
                onResetMaster();
                onClose();
              }}
              className="inline-flex items-center justify-center rounded-xl border border-neutral-200 bg-white px-4 py-2.5 text-xs font-semibold text-neutral-600 transition hover:bg-neutral-50"
            >
              Reset to Master CSV
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
