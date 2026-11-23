import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  CheckSquare,
  ChevronDown,
  ChevronRight,
  Database,
  Download,
  FileCode2,
  FileSpreadsheet,
  Filter,
  Loader2,
  RefreshCw,
  RotateCcw,
  Search,
  ShieldCheck,
  Square,
  Table2,
  Terminal,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import type { PrimaryErpModule } from "../lib/rbac";

type AccessExportFormat = "xml" | "xlsx" | "sql" | "accdb-ps1";

interface AccessTableColumn {
  name: string;
  accessType: "TEXT" | "MEMO" | "DOUBLE" | "BOOLEAN";
}

interface AccessTableSummary {
  tableName: string;
  sheetName: string;
  module: PrimaryErpModule;
  moduleLabel: string;
  label: string;
  sourceCollection: string;
  rowCount: number;
  totalUnfilteredCount: number;
  columns: AccessTableColumn[];
  sampleRows: Record<string, string | number | boolean | null>[];
}

interface AccessBackupPreview {
  generatedAt: string;
  exportedBy: string;
  role: string;
  authorizedModules: PrimaryErpModule[];
  selectedModules: PrimaryErpModule[];
  filters: {
    search: string;
    status: string;
    dateFrom: string;
    dateTo: string;
    includeEmptyTables: boolean;
  };
  availableStatuses: string[];
  moduleSummary: Array<{
    module: PrimaryErpModule;
    label: string;
    tableCount: number;
    rowCount: number;
    unfilteredRowCount: number;
  }>;
  tables: AccessTableSummary[];
  totalRows: number;
  totalTables: number;
}

interface AccessBackupPanelProps {
  initialModule?: PrimaryErpModule | "all";
  compact?: boolean;
}

const MODULE_ACCENT: Record<PrimaryErpModule, string> = {
  core: "bg-indigo-50 text-indigo-700 border-indigo-200",
  textile: "bg-cyan-50 text-cyan-700 border-cyan-200",
  garments: "bg-emerald-50 text-emerald-700 border-emerald-200",
  "print-emb": "bg-violet-50 text-violet-700 border-violet-200",
  wash: "bg-blue-50 text-blue-700 border-blue-200",
  logistics: "bg-rose-50 text-rose-700 border-rose-200",
  shared: "bg-amber-50 text-amber-800 border-amber-200",
};

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export default function AccessBackupPanel({
  initialModule = "all",
  compact = false,
}: AccessBackupPanelProps) {
  const [selectedModules, setSelectedModules] = useState<string[]>(
    initialModule === "all" ? ["all"] : [initialModule]
  );
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("ALL");
  const [dateFrom, setDateFrom] = useState("");
  const [dateTo, setDateTo] = useState("");
  const [includeEmptyTables, setIncludeEmptyTables] = useState(true);
  const [excludedTables, setExcludedTables] = useState<Set<string>>(new Set());
  const [expandedTable, setExpandedTable] = useState<string | null>(null);

  const [preview, setPreview] = useState<AccessBackupPreview | null>(null);
  const [loading, setLoading] = useState(true);
  const [downloadingFormat, setDownloadingFormat] = useState<AccessExportFormat | null>(null);

  const fetchPreview = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/backup/access/preview", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          modules: selectedModules,
          search,
          status,
          dateFrom,
          dateTo,
          includeEmptyTables,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Failed to load Microsoft Access backup preview");
      setPreview(data);
    } catch (err: any) {
      toast.error(err.message || "Unable to preview Microsoft Access backup");
    } finally {
      setLoading(false);
    }
  }, [selectedModules, search, status, dateFrom, dateTo, includeEmptyTables]);

  useEffect(() => {
    const timer = window.setTimeout(() => {
      fetchPreview();
    }, 220);
    return () => window.clearTimeout(timer);
  }, [fetchPreview]);

  const authorizedModules = preview?.authorizedModules || [];
  const activeModuleSet = useMemo(() => {
    if (selectedModules.includes("all")) return new Set<string>(authorizedModules);
    return new Set<string>(selectedModules);
  }, [selectedModules, authorizedModules]);

  const toggleModule = (mod: PrimaryErpModule) => {
    setExcludedTables(new Set());
    setSelectedModules((prev) => {
      const current = prev.includes("all") ? [...authorizedModules] : [...prev];
      if (current.includes(mod)) {
        const next = current.filter((m) => m !== mod);
        return next.length === 0 ? [mod] : next;
      }
      const next = [...current, mod];
      if (authorizedModules.length > 0 && next.length >= authorizedModules.length) {
        return ["all"];
      }
      return next;
    });
  };

  const selectAllModules = () => {
    setExcludedTables(new Set());
    setSelectedModules(["all"]);
  };

  const resetFilters = () => {
    setSelectedModules(initialModule === "all" ? ["all"] : [initialModule]);
    setSearch("");
    setStatus("ALL");
    setDateFrom("");
    setDateTo("");
    setIncludeEmptyTables(true);
    setExcludedTables(new Set());
  };

  const toggleTableInclusion = (tableName: string) => {
    setExcludedTables((prev) => {
      const next = new Set(prev);
      if (next.has(tableName)) next.delete(tableName);
      else next.add(tableName);
      return next;
    });
  };

  const includedTables = useMemo(() => {
    if (!preview) return [];
    return preview.tables.filter((t) => !excludedTables.has(t.tableName));
  }, [preview, excludedTables]);

  const includedRowCount = useMemo(
    () => includedTables.reduce((sum, t) => sum + t.rowCount, 0),
    [includedTables]
  );

  const handleDownload = async (format: AccessExportFormat) => {
    if (includedTables.length === 0) {
      toast.error("Please keep at least one table selected before downloading.");
      return;
    }

    setDownloadingFormat(format);
    const toastId = toast.loading("Building Microsoft Access backup package...");

    try {
      const res = await fetch("/api/backup/access/download", {
        method: "POST",
        credentials: "include",
        headers: getAuthHeaders(),
        body: JSON.stringify({
          format,
          modules: selectedModules,
          tableNames: includedTables.map((t) => t.tableName),
          search,
          status,
          dateFrom,
          dateTo,
          includeEmptyTables,
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Download failed");
      }

      const disposition = res.headers.get("Content-Disposition") || "";
      const match = disposition.match(/filename="([^"]+)"/);
      const extMap: Record<AccessExportFormat, string> = {
        xml: "xml",
        xlsx: "xlsx",
        sql: "sql",
        "accdb-ps1": "ps1",
      };
      const filename =
        match?.[1] ||
        `ERP_SYSTEM_MSAccess_${new Date().toISOString().slice(0, 10)}.${extMap[format]}`;

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      window.URL.revokeObjectURL(url);
      a.remove();

      toast.success(`Downloaded ${filename} (${includedTables.length} tables, ${includedRowCount} rows)`, {
        id: toastId,
      });
    } catch (err: any) {
      toast.error(err.message || "Failed to download Microsoft Access backup", { id: toastId });
    } finally {
      setDownloadingFormat(null);
    }
  };

  return (
    <div className={cn("space-y-6", compact ? "text-sm" : "")}>
      {/* Header Banner */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 shadow-xs">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-rose-700 text-white flex items-center justify-center shrink-0 shadow-sm">
              <Database size={24} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  Microsoft Access Backup &amp; Module Filter Engine
                </h2>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-rose-50 text-rose-700 border border-rose-200">
                  MS Access (.accdb / .xml / .xlsx / .sql)
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Filter ERP data by module, table, buyer/style, status, or date range — then export normalized Microsoft Access tables &amp; module filter queries in 1 click.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <div className="px-3 py-1.5 rounded-lg bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-700 flex items-center gap-1.5">
              <ShieldCheck size={14} className="text-emerald-600" />
              <span>
                {includedTables.length} Tables ·{" "}
                <strong className="text-slate-900">{includedRowCount.toLocaleString()}</strong> Rows Ready
              </span>
            </div>
            <button
              type="button"
              onClick={fetchPreview}
              disabled={loading}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw size={13} className={loading ? "animate-spin" : ""} />
              Refresh
            </button>
          </div>
        </div>
      </div>

      {/* Step 1: Module-Based Filter Selector */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Filter size={16} className="text-rose-700" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              1. Module-Based Filter Selection
            </h3>
          </div>
          <div className="flex items-center gap-2">
            {authorizedModules.length > 1 && (
              <button
                type="button"
                onClick={selectAllModules}
                className={cn(
                  "px-3 py-1.5 rounded-lg text-xs font-bold border transition-colors cursor-pointer",
                  selectedModules.includes("all")
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                )}
              >
                All Authorized Modules ({authorizedModules.length})
              </button>
            )}
            <button
              type="button"
              onClick={resetFilters}
              className="px-3 py-1.5 rounded-lg text-xs font-bold border border-slate-200 text-slate-600 hover:bg-slate-50 flex items-center gap-1.5 cursor-pointer"
            >
              <RotateCcw size={13} />
              Reset
            </button>
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-7 gap-2.5">
          {(preview?.moduleSummary || []).map((item) => {
            const isSelected = activeModuleSet.has(item.module);
            return (
              <button
                key={item.module}
                type="button"
                onClick={() => toggleModule(item.module)}
                className={cn(
                  "p-3 rounded-xl border text-left transition-all cursor-pointer flex flex-col justify-between gap-2",
                  isSelected
                    ? "bg-rose-50/70 border-rose-500 ring-1 ring-rose-500"
                    : "bg-slate-50/60 border-slate-200 opacity-70 hover:opacity-100"
                )}
              >
                <div className="flex items-center justify-between gap-1">
                  <span
                    className={cn(
                      "px-2 py-0.5 rounded text-[10px] font-black uppercase border",
                      MODULE_ACCENT[item.module]
                    )}
                  >
                    {item.module}
                  </span>
                  {isSelected ? (
                    <CheckSquare size={15} className="text-rose-700 shrink-0" />
                  ) : (
                    <Square size={15} className="text-slate-400 shrink-0" />
                  )}
                </div>
                <div>
                  <div className="text-xs font-bold text-slate-900 truncate">{item.label}</div>
                  <div className="text-[11px] text-slate-500 mt-0.5">
                    <strong className="text-slate-800">{item.rowCount.toLocaleString()}</strong> rows ·{" "}
                    {item.tableCount} tbl
                  </div>
                </div>
              </button>
            );
          })}
        </div>

        {/* Advanced Data Filters */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-5 gap-3 pt-3 border-t border-slate-200">
          <div className="lg:col-span-2 relative">
            <Search size={14} className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter by Buyer, Style No, File No, Code, or Keyword..."
              className="w-full pl-9 pr-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30 focus:border-rose-500"
            />
          </div>

          <select
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 font-semibold focus:outline-none focus:ring-2 focus:ring-rose-500/30"
          >
            <option value="ALL">All Statuses</option>
            {(preview?.availableStatuses || []).map((st) => (
              <option key={st} value={st}>
                Status: {st}
              </option>
            ))}
          </select>

          <input
            type="date"
            value={dateFrom}
            onChange={(e) => setDateFrom(e.target.value)}
            title="Date From"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
          />

          <input
            type="date"
            value={dateTo}
            onChange={(e) => setDateTo(e.target.value)}
            title="Date To"
            className="px-3 py-2 text-xs rounded-lg border border-slate-200 bg-slate-50 text-slate-900 focus:outline-none focus:ring-2 focus:ring-rose-500/30"
          />
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-slate-600 cursor-pointer select-none">
          <input
            type="checkbox"
            checked={includeEmptyTables}
            onChange={(e) => setIncludeEmptyTables(e.target.checked)}
            className="rounded border-slate-300 text-rose-700 focus:ring-rose-500"
          />
          <span>Include empty module tables (preserves complete Microsoft Access schema structure)</span>
        </label>
      </div>

      {/* Step 2: Download in Microsoft Access Formats */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-2">
            <Download size={16} className="text-rose-700" />
            <h3 className="text-sm font-bold text-slate-900 uppercase tracking-wide">
              2. Download Microsoft Access Backup Package
            </h3>
          </div>
          <span className="text-[11px] text-slate-500 font-medium">
            All passwords &amp; secret keys are automatically stripped before export
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-3.5">
          {/* Format 1: Native Access XML + XSD */}
          <button
            type="button"
            disabled={downloadingFormat !== null || includedTables.length === 0}
            onClick={() => handleDownload("xml")}
            className="group p-4 rounded-xl border-2 border-rose-600 bg-rose-50/60 hover:bg-rose-50 text-left transition-all cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-rose-700 text-white flex items-center justify-center shrink-0">
                {downloadingFormat === "xml" ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <FileCode2 size={18} />
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-rose-700 text-white text-[10px] font-black uppercase">
                Recommended
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                MS Access Native XML (.xml)
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Includes embedded XSD Schema + Module Catalog. Open MS Access → <strong>External Data → XML File</strong> to import every table in 1 click.
              </p>
            </div>
            <div className="text-xs font-bold text-rose-700 flex items-center gap-1.5">
              <Download size={13} />
              Download Access XML + Schema
            </div>
          </button>

          {/* Format 2: Native .accdb 1-Click Builder */}
          <button
            type="button"
            disabled={downloadingFormat !== null || includedTables.length === 0}
            onClick={() => handleDownload("accdb-ps1")}
            className="group p-4 rounded-xl border border-slate-200 hover:border-indigo-500 bg-slate-50/70 hover:bg-indigo-50/40 text-left transition-all cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-indigo-700 text-white flex items-center justify-center shrink-0">
                {downloadingFormat === "accdb-ps1" ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Terminal size={18} />
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-indigo-100 text-indigo-800 text-[10px] font-black uppercase border border-indigo-200">
                Native .accdb
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                1-Click .accdb Builder (.ps1)
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Right-click → <strong>Run with PowerShell</strong> on Windows to auto-generate a native <code>.accdb</code> with tables &amp; saved <code>qry_Filter_*</code> queries.
              </p>
            </div>
            <div className="text-xs font-bold text-indigo-700 flex items-center gap-1.5">
              <Download size={13} />
              Download .accdb Auto-Builder
            </div>
          </button>

          {/* Format 3: Multi-Table Workbook (.xlsx) */}
          <button
            type="button"
            disabled={downloadingFormat !== null || includedTables.length === 0}
            onClick={() => handleDownload("xlsx")}
            className="group p-4 rounded-xl border border-slate-200 hover:border-emerald-500 bg-slate-50/70 hover:bg-emerald-50/40 text-left transition-all cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-emerald-700 text-white flex items-center justify-center shrink-0">
                {downloadingFormat === "xlsx" ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <FileSpreadsheet size={18} />
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-emerald-100 text-emerald-800 text-[10px] font-black uppercase border border-emerald-200">
                Multi-Table
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                Access Multi-Table (.xlsx)
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Normalized sheets per module + Index tab. Import via MS Access → <strong>External Data → Excel</strong> or open in Excel/LibreOffice.
              </p>
            </div>
            <div className="text-xs font-bold text-emerald-700 flex items-center gap-1.5">
              <Download size={13} />
              Download Multi-Table Excel
            </div>
          </button>

          {/* Format 4: Jet/ACE SQL Script (.sql) */}
          <button
            type="button"
            disabled={downloadingFormat !== null || includedTables.length === 0}
            onClick={() => handleDownload("sql")}
            className="group p-4 rounded-xl border border-slate-200 hover:border-amber-500 bg-slate-50/70 hover:bg-amber-50/40 text-left transition-all cursor-pointer disabled:opacity-50 flex flex-col justify-between gap-3"
          >
            <div className="flex items-start justify-between gap-2">
              <div className="w-10 h-10 rounded-lg bg-amber-600 text-white flex items-center justify-center shrink-0">
                {downloadingFormat === "sql" ? (
                  <Loader2 size={18} className="animate-spin" />
                ) : (
                  <Database size={18} />
                )}
              </div>
              <span className="px-2 py-0.5 rounded bg-amber-100 text-amber-800 text-[10px] font-black uppercase border border-amber-200">
                Jet / ACE SQL
              </span>
            </div>
            <div>
              <div className="text-sm font-extrabold text-slate-900">
                MS Access SQL + Views (.sql)
              </div>
              <p className="text-[11px] text-slate-600 mt-1 leading-relaxed">
                Complete Access DDL (<code>CREATE TABLE</code>, <code>INSERT INTO</code>) plus pre-built <code>qry_Filter_Module_*</code> SQL filter views.
              </p>
            </div>
            <div className="text-xs font-bold text-amber-700 flex items-center gap-1.5">
              <Download size={13} />
              Download Access SQL Script
            </div>
          </button>
        </div>
      </div>

      {/* Step 3: Live Filtered Access Tables Preview */}
      <div className="bg-white border border-slate-200 rounded-2xl overflow-hidden">
        <div className="px-5 py-3.5 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2 bg-slate-50/70">
          <div className="flex items-center gap-2">
            <Table2 size={16} className="text-slate-700" />
            <h3 className="text-sm font-bold text-slate-900">
              3. Filtered Microsoft Access Tables Preview ({preview?.tables.length || 0} Tables)
            </h3>
          </div>
          <span className="text-xs text-slate-500">
            Click any table row to preview live columns &amp; filtered records before exporting
          </span>
        </div>

        {loading && !preview ? (
          <div className="p-10 flex items-center justify-center gap-2 text-slate-500 text-sm">
            <Loader2 size={18} className="animate-spin text-rose-700" />
            Scanning ERP module tables...
          </div>
        ) : (preview?.tables.length || 0) === 0 ? (
          <div className="p-10 text-center text-sm text-slate-500">
            No tables match your current filter criteria. Try clearing the search or enabling empty table schemas.
          </div>
        ) : (
          <div className="divide-y divide-slate-200">
            {(preview?.tables || []).map((tbl) => {
              const isIncluded = !excludedTables.has(tbl.tableName);
              const isExpanded = expandedTable === tbl.tableName;
              const previewCols = tbl.columns.slice(0, 7);

              return (
                <div key={tbl.tableName} className="transition-colors">
                  <div className="px-5 py-3 flex flex-wrap items-center justify-between gap-3 hover:bg-slate-50/80">
                    <div className="flex items-center gap-3 min-w-0">
                      <button
                        type="button"
                        onClick={() => toggleTableInclusion(tbl.tableName)}
                        className="text-slate-600 hover:text-rose-700 cursor-pointer shrink-0"
                        title={isIncluded ? "Exclude table from export" : "Include table in export"}
                      >
                        {isIncluded ? (
                          <CheckSquare size={17} className="text-rose-700" />
                        ) : (
                          <Square size={17} className="text-slate-400" />
                        )}
                      </button>

                      <button
                        type="button"
                        onClick={() => setExpandedTable(isExpanded ? null : tbl.tableName)}
                        className="flex items-center gap-2 text-left min-w-0 cursor-pointer"
                      >
                        {isExpanded ? (
                          <ChevronDown size={15} className="text-slate-500 shrink-0" />
                        ) : (
                          <ChevronRight size={15} className="text-slate-500 shrink-0" />
                        )}
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-mono text-xs font-bold text-slate-900">
                              {tbl.tableName}
                            </span>
                            <span
                              className={cn(
                                "px-2 py-0.5 rounded text-[10px] font-black uppercase border",
                                MODULE_ACCENT[tbl.module]
                              )}
                            >
                              {tbl.module}
                            </span>
                          </div>
                          <div className="text-[11px] text-slate-500 truncate">{tbl.label}</div>
                        </div>
                      </button>
                    </div>

                    <div className="flex items-center gap-3 text-xs shrink-0">
                      <span className="text-slate-500 font-mono">{tbl.columns.length} cols</span>
                      <span
                        className={cn(
                          "px-2.5 py-0.5 rounded-md font-bold tabular-nums",
                          tbl.rowCount > 0
                            ? "bg-emerald-50 text-emerald-700 border border-emerald-200"
                            : "bg-slate-100 text-slate-500 border border-slate-200"
                        )}
                      >
                        {tbl.rowCount.toLocaleString()} / {tbl.totalUnfilteredCount.toLocaleString()} rows
                      </span>
                    </div>
                  </div>

                  {isExpanded && (
                    <div className="px-5 pb-4 pt-1 bg-slate-50/60 border-t border-slate-200">
                      <div className="flex flex-wrap gap-1.5 mb-3">
                        {tbl.columns.map((c) => (
                          <span
                            key={c.name}
                            className="px-2 py-0.5 rounded bg-white border border-slate-200 text-[10px] font-mono text-slate-700"
                          >
                            {c.name}
                            <span className="text-slate-400 ml-1">({c.accessType})</span>
                          </span>
                        ))}
                      </div>

                      {tbl.sampleRows.length > 0 ? (
                        <div className="overflow-x-auto border border-slate-200 rounded-lg bg-white">
                          <table className="w-full text-left border-collapse text-[11px]">
                            <thead>
                              <tr className="bg-slate-100 border-b border-slate-200">
                                {previewCols.map((c) => (
                                  <th
                                    key={c.name}
                                    className="px-2.5 py-1.5 font-mono font-bold text-slate-700 whitespace-nowrap"
                                  >
                                    {c.name}
                                  </th>
                                ))}
                              </tr>
                            </thead>
                            <tbody className="divide-y divide-slate-200">
                              {tbl.sampleRows.map((row, idx) => (
                                <tr key={idx} className="hover:bg-slate-50">
                                  {previewCols.map((c) => (
                                    <td
                                      key={c.name}
                                      className="px-2.5 py-1.5 text-slate-700 max-w-[220px] truncate"
                                    >
                                      {row[c.name] === null || row[c.name] === undefined
                                        ? "—"
                                        : String(row[c.name])}
                                    </td>
                                  ))}
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <p className="text-xs text-slate-500 italic">
                          0 matching rows — table schema will still be created cleanly in Microsoft Access.
                        </p>
                      )}
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
