import React, { lazy, Suspense, useEffect, useState } from "react";
import {
  Copy,
  Download,
  ExternalLink,
  Globe,
  Loader2,
  Maximize2,
  Minimize2,
  RefreshCw,
  ShieldCheck,
  Table2,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import {
  exportRowsToCsvBlob,
  exportRowsToParquetBlob,
  exportRowsToTsvString,
  exportRowsToXlsxBlob,
} from "../lib/rowZeroEngine";
import type { ReportDatasetInput } from "../pages/RowZeroStudio";

const RowZeroStudio = lazy(() => import("../pages/RowZeroStudio"));

const STORAGE_KEY_EMBED_URL = "erp_report_register_rowzero_embed_url";

export interface ReportRegisterRowZeroEmbedProps {
  activeReportDataset: ReportDatasetInput | null;
  reportDatasets: ReportDatasetInput[];
  onSelectReportId?: (reportId: string) => void;
  filterSummary?: string;
}

type EmbedEngineMode = "native" | "iframe";

function validateRowZeroEmbedUrl(raw: string): { valid: boolean; normalized: string; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) {
    return { valid: false, normalized: "", error: "Enter a RowZero workbook URL." };
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== "https:") {
      return { valid: false, normalized: "", error: "Only HTTPS RowZero URLs are permitted." };
    }
    const host = parsed.hostname.toLowerCase();
    if (host !== "rowzero.com" && !host.endsWith(".rowzero.com")) {
      return {
        valid: false,
        normalized: "",
        error: "URL must point to rowzero.com (e.g. https://rowzero.com/workbook/...).",
      };
    }
    return { valid: true, normalized: parsed.toString() };
  } catch {
    return { valid: false, normalized: "", error: "Invalid URL format." };
  }
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function ReportRegisterRowZeroEmbed({
  activeReportDataset,
  reportDatasets,
  onSelectReportId,
  filterSummary,
}: ReportRegisterRowZeroEmbedProps) {
  const [engineMode, setEngineMode] = useState<EmbedEngineMode>("native");
  const [savedIframeUrl, setSavedIframeUrl] = useState<string>(() => {
    if (typeof window === "undefined") return "";
    return localStorage.getItem(STORAGE_KEY_EMBED_URL) || "";
  });
  const [urlDraft, setUrlDraft] = useState<string>(savedIframeUrl);
  const [urlError, setUrlError] = useState<string>("");
  const [iframeKey, setIframeKey] = useState<number>(0);
  const [expandedHeight, setExpandedHeight] = useState<boolean>(false);

  useEffect(() => {
    setUrlDraft(savedIframeUrl);
  }, [savedIframeUrl]);

  const handleConnectWorkbook = (e: React.FormEvent) => {
    e.preventDefault();
    const check = validateRowZeroEmbedUrl(urlDraft);
    if (!check.valid) {
      setUrlError(check.error || "Invalid RowZero URL");
      return;
    }
    setUrlError("");
    setSavedIframeUrl(check.normalized);
    localStorage.setItem(STORAGE_KEY_EMBED_URL, check.normalized);
    setIframeKey((k) => k + 1);
    toast.success("RowZero Cloud workbook embedded in Report Register");
  };

  const handleDisconnectWorkbook = () => {
    setSavedIframeUrl("");
    setUrlDraft("");
    setUrlError("");
    localStorage.removeItem(STORAGE_KEY_EMBED_URL);
  };

  const handleQuickExportForCloud = (fmt: "parquet" | "csv" | "xlsx") => {
    if (!activeReportDataset || activeReportDataset.columns.length === 0) {
      toast.error("No active report rows available to export");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const safeName = activeReportDataset.id.replace(/[^a-zA-Z0-9_-]+/g, "_");
    const { columns, rows } = activeReportDataset;
    if (fmt === "parquet") {
      triggerDownload(exportRowsToParquetBlob(columns, rows, safeName), `${safeName}_${stamp}.parquet`);
    } else if (fmt === "csv") {
      triggerDownload(exportRowsToCsvBlob(columns, rows), `${safeName}_${stamp}.csv`);
    } else {
      triggerDownload(exportRowsToXlsxBlob(columns, rows, safeName), `${safeName}_${stamp}.xlsx`);
    }
    toast.success(`Exported "${activeReportDataset.name}" as .${fmt} for RowZero`);
  };

  const handleCopyActiveTsv = async () => {
    if (!activeReportDataset || activeReportDataset.rows.length === 0) {
      toast.error("No rows available to copy");
      return;
    }
    try {
      const tsv = exportRowsToTsvString(
        activeReportDataset.columns,
        activeReportDataset.rows.slice(0, 5000)
      );
      await navigator.clipboard.writeText(tsv);
      toast.success(
        `Copied ${Math.min(activeReportDataset.rows.length, 5000).toLocaleString()} rows — paste directly into RowZero`
      );
    } catch {
      toast.error("Clipboard copy blocked by browser permissions");
    }
  };

  return (
    <div className="space-y-3">
      {/* RowZero Workbook Wrapper Mode Strip */}
      <div className="bg-white border border-slate-200 rounded-xl px-4 py-2.5 flex flex-wrap items-center justify-between gap-2.5">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[11px] font-extrabold uppercase tracking-wider text-slate-500">
            Workbook Interface:
          </span>
          <div className="inline-flex items-center bg-slate-100 p-0.5 rounded-lg border border-slate-200">
            <button
              type="button"
              onClick={() => setEngineMode("native")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                engineMode === "native"
                  ? "bg-slate-900 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Table2 className="w-3.5 h-3.5 text-sky-400" />
              Built-In RowZero Studio (Live Synced)
            </button>
            <button
              type="button"
              onClick={() => setEngineMode("iframe")}
              className={cn(
                "px-2.5 py-1 rounded-md text-xs font-bold inline-flex items-center gap-1.5 transition-colors cursor-pointer",
                engineMode === "iframe"
                  ? "bg-blue-600 text-white"
                  : "text-slate-600 hover:text-slate-900"
              )}
            >
              <Globe className="w-3.5 h-3.5" />
              RowZero Cloud Workbook (iFrame)
            </button>
          </div>
          {filterSummary && (
            <span className="text-[11px] font-mono text-slate-600 bg-slate-50 border border-slate-200 px-2 py-0.5 rounded">
              {filterSummary}
            </span>
          )}
        </div>

        <div className="flex items-center gap-2 text-[11px] text-slate-600">
          <span className="font-semibold">Active Report:</span>
          <span className="font-bold text-slate-900">
            {activeReportDataset?.name || "None"} ({activeReportDataset?.rows.length.toLocaleString() || 0} rows)
          </span>
        </div>
      </div>

      {/* MODE 1: NATIVE EMBEDDED ROWZERO STUDIO */}
      {engineMode === "native" ? (
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" />
              Loading RowZero Workbook Studio...
            </div>
          }
        >
          <RowZeroStudio
            embedded
            activeReportDataset={activeReportDataset}
            reportDatasets={reportDatasets}
            onSelectReportId={onSelectReportId}
          />
        </Suspense>
      ) : (
        /* MODE 2: ROWZERO CLOUD WORKBOOK IFRAME WRAPPER */
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {/* Cloud Embed Toolbar */}
          <div className="p-3.5 bg-slate-900 text-white flex flex-col lg:flex-row lg:items-center justify-between gap-3">
            <form onSubmit={handleConnectWorkbook} className="flex flex-wrap items-center gap-2 flex-1 min-w-0">
              <div className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-bold shrink-0">
                <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                <span>RowZero URL</span>
              </div>
              <input
                type="url"
                value={urlDraft}
                onChange={(e) => {
                  setUrlDraft(e.target.value);
                  if (urlError) setUrlError("");
                }}
                placeholder="https://rowzero.com/workbook/..."
                className="flex-1 min-w-[220px] px-3 py-1.5 rounded-lg bg-slate-800 border border-slate-700 text-xs font-mono text-white placeholder:text-slate-400 focus:outline-none focus:border-sky-400"
              />
              <button
                type="submit"
                className="px-3.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer shrink-0"
              >
                Load Workbook
              </button>
              {savedIframeUrl && (
                <>
                  <button
                    type="button"
                    onClick={() => setIframeKey((k) => k + 1)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                    title="Reload RowZero frame"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => setExpandedHeight((v) => !v)}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 cursor-pointer"
                    title={expandedHeight ? "Compact height" : "Expand workbook height"}
                  >
                    {expandedHeight ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
                  </button>
                  <a
                    href={savedIframeUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold"
                  >
                    Open Tab <ExternalLink className="w-3 h-3" />
                  </a>
                  <button
                    type="button"
                    onClick={handleDisconnectWorkbook}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-600 border border-slate-700 text-slate-300 hover:text-white cursor-pointer"
                    title="Clear embedded workbook URL"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </>
              )}
            </form>

            {/* Quick Live Report Export into Embedded Cloud Workbook */}
            <div className="flex flex-wrap items-center gap-1.5 shrink-0">
              <button
                type="button"
                onClick={handleCopyActiveTsv}
                className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-[11px] font-bold cursor-pointer"
                title="Copy active filtered Report Register rows as TSV and paste into RowZero"
              >
                <Copy className="w-3 h-3" /> Copy TSV
              </button>
              {(["parquet", "csv", "xlsx"] as const).map((fmt) => (
                <button
                  key={fmt}
                  type="button"
                  onClick={() => handleQuickExportForCloud(fmt)}
                  className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-[11px] font-bold uppercase cursor-pointer"
                >
                  <Download className="w-3 h-3" />.{fmt}
                </button>
              ))}
            </div>
          </div>

          {urlError && (
            <div className="px-4 py-2 bg-rose-50 border-b border-rose-200 text-xs font-semibold text-rose-700">
              {urlError}
            </div>
          )}

          {/* Embedded RowZero iFrame or Setup Guide */}
          {savedIframeUrl ? (
            <div className="relative bg-slate-50">
              <iframe
                key={iframeKey}
                src={savedIframeUrl}
                title="RowZero Cloud Workbook"
                sandbox="allow-scripts allow-same-origin allow-forms allow-popups allow-downloads"
                referrerPolicy="no-referrer"
                className={cn(
                  "w-full border-0 bg-white transition-all",
                  expandedHeight ? "h-[820px]" : "h-[640px]"
                )}
              />
              <div className="px-4 py-2 bg-slate-100 border-t border-slate-200 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600">
                <span>
                  Note: If your browser blocks sign-in inside an embedded frame for private RowZero sheets, use{" "}
                  <strong>Open Tab</strong> above or switch back to <strong>Built-In RowZero Studio</strong> for instant live ERP sync.
                </span>
                <button
                  type="button"
                  onClick={() => setEngineMode("native")}
                  className="font-bold text-blue-700 hover:underline cursor-pointer"
                >
                  Switch to Built-In Studio
                </button>
              </div>
            </div>
          ) : (
            <div className="p-8 md:p-10 text-center space-y-4 bg-slate-50">
              <div className="w-12 h-12 rounded-xl bg-blue-100 text-blue-700 flex items-center justify-center mx-auto">
                <Globe className="w-6 h-6" />
              </div>
              <div className="space-y-1 max-w-xl mx-auto">
                <h3 className="text-sm font-extrabold text-slate-900">
                  Embed a Live RowZero Cloud Workbook inside Report Register
                </h3>
                <p className="text-xs text-slate-600 leading-relaxed">
                  Paste any shared <strong>https://rowzero.com/workbook/...</strong> URL above to render your live RowZero Cloud spreadsheet right inside Report Register. Use <strong>Copy TSV</strong> or <strong>.parquet / .xlsx</strong> export in the top bar to push your filtered Report Register data straight into RowZero Free ($0).
                </p>
              </div>
              <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setEngineMode("native")}
                  className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
                >
                  Use Built-In RowZero Studio (No Login Needed)
                </button>
                <a
                  href="https://rowzero.com/docs/overview"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-100 text-slate-800 text-xs font-bold"
                >
                  RowZero Docs <ExternalLink className="w-3.5 h-3.5" />
                </a>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
