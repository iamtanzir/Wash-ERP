import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Table2,
  Upload,
  Download,
  RefreshCw,
  Calculator,
  BarChart3,
  Database,
  Plus,
  Trash2,
  Search,
  ArrowUpDown,
  Zap,
  FileSpreadsheet,
  Layers,
  CheckCircle2,
  BookOpen,
  ExternalLink,
  X,
  Globe,
  CloudDownload,
  ArrowRight,
} from "lucide-react";
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Legend,
} from "recharts";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import {
  ROWZERO_FORMULA_CATALOG,
  applyComputedColumns,
  coerceNumeric,
  computeRowZeroPivot,
  evaluateRowZeroFormula,
  exportRowsToCsvBlob,
  exportRowsToJsonlBlob,
  exportRowsToParquetBlob,
  exportRowsToXlsxBlob,
  generateLargeRmgBenchmarkDataset,
  importDataFileToRowZero,
  type ComputedColumnDef,
  type DataRow,
  type PivotAggregation,
  type PivotDisplayMode,
} from "../lib/rowZeroEngine";
import {
  getRowZeroApiStatus,
  listRowZeroErpDatasets,
  loadRowZeroErpDataset,
  listRowZeroIndustrialPresets,
  importDatasetFromRowZeroApi,
  commitDatasetDirectlyToErp,
  type ErpDatasetCatalogEntry,
  type IndustrialPresetMeta,
  type RowZeroApiStatus,
} from "../lib/rowZeroApiService";

type StudioTab = "grid" | "pivot" | "datasets" | "api" | "import";
type DirectErpTargetTable = "erp_orders" | "sewing_line_logs" | "erp_suite_records" | "rowzero_imported_datasets";

const ROW_HEIGHT = 34;
const VIEWPORT_HEIGHT = 480;
const OVERSCAN = 10;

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

export default function RowZeroStudio() {
  const [activeTab, setActiveTab] = useState<StudioTab>("grid");

  // ERP Dataset Catalog
  const [catalog, setCatalog] = useState<ErpDatasetCatalogEntry[]>([]);
  const [loadingCatalog, setLoadingCatalog] = useState(true);

  // RowZero API Service State
  const [apiStatus, setApiStatus] = useState<RowZeroApiStatus | null>(null);
  const [presets, setPresets] = useState<IndustrialPresetMeta[]>([]);
  const [apiImportMode, setApiImportMode] = useState<"preset" | "workbook" | "url">("preset");
  const [selectedPresetId, setSelectedPresetId] = useState<string>("rmg_sewing_efficiency_benchmark");
  const [wbId, setWbId] = useState<string>("");
  const [tblId, setTblId] = useState<string>("");
  const [remoteDatasetUrl, setRemoteDatasetUrl] = useState<string>("");
  const [importingFromApi, setImportingFromApi] = useState<boolean>(false);

  // Direct-to-ERP Commit Modal
  const [showCommitErpModal, setShowCommitErpModal] = useState(false);
  const [commitTargetTable, setCommitTargetTable] = useState<DirectErpTargetTable>("rowzero_imported_datasets");
  const [commitDatasetName, setCommitDatasetName] = useState("");
  const [committingToErp, setCommittingToErp] = useState(false);

  // Active Workbook Data Table
  const [activeKey, setActiveKey] = useState<string>("");
  const [datasetName, setDatasetName] = useState<string>("Loading ERP Dataset...");
  const [datasetSource, setDatasetSource] = useState<"erp" | "import" | "benchmark" | "api">("erp");
  const [baseColumns, setBaseColumns] = useState<string[]>([]);
  const [baseRows, setBaseRows] = useState<DataRow[]>([]);
  const [computedColumns, setComputedColumns] = useState<ComputedColumnDef[]>([]);
  const [loadedAt, setLoadedAt] = useState<string>("");
  const [loadTimeMs, setLoadTimeMs] = useState<number>(0);
  const [loadingData, setLoadingData] = useState<boolean>(false);

  // Search, Sort & Virtual Scroll
  const [searchTerm, setSearchTerm] = useState("");
  const [sortCol, setSortCol] = useState<string>("");
  const [sortDir, setSortDir] = useState<"asc" | "desc">("asc");
  const [scrollTop, setScrollTop] = useState(0);
  const scrollContainerRef = useRef<HTMLDivElement | null>(null);

  // Formula Bar
  const [formulaInput, setFormulaInput] = useState("=SUM(order_qty)");
  const [showFormulaCatalog, setShowFormulaCatalog] = useState(false);

  // Computed Column Builder
  const [showComputedModal, setShowComputedModal] = useState(false);
  const [newColName, setNewColName] = useState("");
  const [newColFormula, setNewColFormula] = useState("");

  // Pivot Config
  const [pivotRowField, setPivotRowField] = useState("");
  const [pivotColField, setPivotColField] = useState("");
  const [pivotValueField, setPivotValueField] = useState("");
  const [pivotAgg, setPivotAgg] = useState<PivotAggregation>("SUM");
  const [pivotMode, setPivotMode] = useState<PivotDisplayMode>("compact");

  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const loadErpDataset = useCallback(async (key: string, silent = false) => {
    setLoadingData(true);
    const t0 = performance.now();
    try {
      const data = await loadRowZeroErpDataset(key);

      const cols: string[] = Array.isArray(data.columns) ? data.columns : [];
      const rows: DataRow[] = Array.isArray(data.rows) ? data.rows : [];
      const suggestedCC: ComputedColumnDef[] = (data.meta?.suggestedComputedColumns || []).map(
        (c: { name: string; formula: string }, idx: number) => ({
          id: `cc_${idx}_${c.name}`,
          name: c.name,
          formula: c.formula,
        })
      );

      setActiveKey(key);
      setDatasetName(data.meta?.name || key);
      setDatasetSource("erp");
      setBaseColumns(cols);
      setBaseRows(rows);
      setComputedColumns(suggestedCC);
      setLoadedAt(data.loadedAt || new Date().toISOString());
      setLoadTimeMs(Math.max(1, Number((performance.now() - t0).toFixed(1))));
      setSearchTerm("");
      setSortCol("");
      setScrollTop(0);
      if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;

      // Auto-configure pivot fields from metadata or inferred schema
      const sp = data.meta?.suggestedPivot;
      const numericCol =
        cols.find((c) => rows.some((r) => typeof r[c] === "number")) || cols[cols.length - 1] || "";
      const textCol =
        cols.find((c) => rows.some((r) => typeof r[c] === "string" && String(r[c]).trim() !== "")) || cols[0] || "";

      setPivotRowField(sp?.rowField && cols.includes(sp.rowField) ? sp.rowField : textCol);
      setPivotColField(sp?.columnField && cols.includes(sp.columnField) ? sp.columnField : "");
      setPivotValueField(sp?.valueField && cols.includes(sp.valueField) ? sp.valueField : numericCol);
      setPivotAgg(sp?.aggregation || "SUM");
      if (numericCol) setFormulaInput(`=SUM(${numericCol})`);

      if (!silent) {
        toast.success(`Loaded "${data.meta?.name || key}" (${rows.length.toLocaleString()} rows)`);
      }
    } catch (err: any) {
      toast.error(err?.message || "Could not load ERP dataset");
    } finally {
      setLoadingData(false);
    }
  }, []);

  const fetchCatalog = useCallback(async () => {
    setLoadingCatalog(true);
    try {
      const [list, statusRes, presetRes] = await Promise.all([
        listRowZeroErpDatasets(),
        getRowZeroApiStatus().catch(() => null),
        listRowZeroIndustrialPresets().catch(() => []),
      ]);
      setCatalog(list);
      if (statusRes) setApiStatus(statusRes);
      if (Array.isArray(presetRes)) setPresets(presetRes);
      if (list.length > 0 && !activeKey) {
        const nonEmpty = list.find((d) => d.rowCount > 0) || list[0];
        await loadErpDataset(nonEmpty.key, true);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load RowZero dataset catalog");
    } finally {
      setLoadingCatalog(false);
    }
  }, [activeKey, loadErpDataset]);

  useEffect(() => {
    fetchCatalog();
  }, [fetchCatalog]);

  // Apply RowZero Data Table Computed Columns
  const { columns: allColumns, rows: enrichedRows } = useMemo(
    () => applyComputedColumns(baseColumns, baseRows, computedColumns),
    [baseColumns, baseRows, computedColumns]
  );

  // Filter & Sort
  const filteredRows = useMemo(() => {
    let list = enrichedRows;
    const q = searchTerm.trim().toLowerCase();
    if (q) {
      list = list.filter((row) => {
        for (let i = 0; i < allColumns.length; i++) {
          const val = row[allColumns[i]];
          if (val !== null && val !== undefined && String(val).toLowerCase().includes(q)) {
            return true;
          }
        }
        return false;
      });
    }
    if (sortCol && allColumns.includes(sortCol)) {
      const dir = sortDir === "asc" ? 1 : -1;
      list = [...list].sort((a, b) => {
        const av = a[sortCol];
        const bv = b[sortCol];
        const an = coerceNumeric(av);
        const bn = coerceNumeric(bv);
        if (an !== null && bn !== null) return (an - bn) * dir;
        return String(av ?? "").localeCompare(String(bv ?? "")) * dir;
      });
    }
    return list;
  }, [enrichedRows, allColumns, searchTerm, sortCol, sortDir]);

  // Live Formula Bar Evaluation
  const formulaEvaluation = useMemo(() => {
    if (!formulaInput.trim()) return { value: "", isError: false };
    const val = evaluateRowZeroFormula(formulaInput, {
      rows: filteredRows,
      columns: allColumns,
    });
    const str = String(val ?? "");
    return { value: str, isError: str.startsWith("#") };
  }, [formulaInput, filteredRows, allColumns]);

  // Column Summary Stats for Numeric Columns
  const numericSummary = useMemo(() => {
    const numCols = allColumns.filter((col) =>
      filteredRows.slice(0, 60).some((r) => typeof r[col] === "number")
    );
    const primary = numCols[0];
    if (!primary) return null;
    let sum = 0;
    let count = 0;
    let min = Infinity;
    let max = -Infinity;
    for (let i = 0; i < filteredRows.length; i++) {
      const n = coerceNumeric(filteredRows[i]?.[primary]);
      if (n !== null) {
        sum += n;
        count++;
        if (n < min) min = n;
        if (n > max) max = n;
      }
    }
    if (count === 0) return null;
    return {
      col: primary,
      sum: Number(sum.toFixed(2)),
      avg: Number((sum / count).toFixed(2)),
      min,
      max,
    };
  }, [allColumns, filteredRows]);

  // Reactive Pivot Table
  const pivotResult = useMemo(() => {
    if (!pivotRowField || !pivotValueField || filteredRows.length === 0) return null;
    return computeRowZeroPivot(filteredRows, {
      rowField: pivotRowField,
      columnField: pivotColField,
      valueField: pivotValueField,
      aggregation: pivotAgg,
      mode: pivotMode,
    });
  }, [filteredRows, pivotRowField, pivotColField, pivotValueField, pivotAgg, pivotMode]);

  // Virtualized Row Window
  const totalHeight = filteredRows.length * ROW_HEIGHT;
  const startIndex = Math.max(0, Math.floor(scrollTop / ROW_HEIGHT) - OVERSCAN);
  const visibleCount = Math.ceil(VIEWPORT_HEIGHT / ROW_HEIGHT) + OVERSCAN * 2;
  const endIndex = Math.min(filteredRows.length, startIndex + visibleCount);
  const visibleRows = filteredRows.slice(startIndex, endIndex);
  const topSpacerHeight = startIndex * ROW_HEIGHT;
  const bottomSpacerHeight = Math.max(0, totalHeight - endIndex * ROW_HEIGHT);

  const handleFileImport = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setLoadingData(true);
    try {
      const imported = await importDataFileToRowZero(file);
      setActiveKey("");
      setDatasetName(`${imported.name} [${imported.format}]`);
      setDatasetSource("import");
      setBaseColumns(imported.columns);
      setBaseRows(imported.rows);
      setComputedColumns([]);
      setLoadedAt(new Date().toISOString());
      setLoadTimeMs(imported.loadTimeMs);
      setSearchTerm("");
      setSortCol("");
      setScrollTop(0);

      const numCol =
        imported.columns.find((c) => imported.rows.slice(0, 30).some((r) => typeof r[c] === "number")) ||
        imported.columns[imported.columns.length - 1] ||
        "";
      const txtCol = imported.columns[0] || "";
      setPivotRowField(txtCol);
      setPivotColField("");
      setPivotValueField(numCol);
      if (numCol) setFormulaInput(`=SUM(${numCol})`);

      setActiveTab("grid");
      toast.success(
        `Imported ${imported.rows.length.toLocaleString()} rows (${imported.format}) in ${imported.loadTimeMs}ms`
      );
    } catch (err: any) {
      toast.error(`Import failed: ${err?.message || "Unsupported or malformed file"}`);
    } finally {
      setLoadingData(false);
      e.target.value = "";
    }
  };

  const handleLoadBenchmark = (count: number) => {
    setLoadingData(true);
    setTimeout(() => {
      const bench = generateLargeRmgBenchmarkDataset(count);
      setActiveKey("");
      setDatasetName(`RMG Factory Big-Data Stress Test (${count.toLocaleString()} Rows)`);
      setDatasetSource("benchmark");
      setBaseColumns(bench.columns);
      setBaseRows(bench.rows);
      setComputedColumns([
        { id: "cc_bal", name: "balance_qty", formula: "=[order_qty] - [produced_qty]" },
        { id: "cc_val", name: "fob_value_usd", formula: "=ROUND([produced_qty] * [fob_usd], 2)" },
      ]);
      setLoadedAt(new Date().toISOString());
      setLoadTimeMs(bench.loadTimeMs);
      setPivotRowField("buyer");
      setPivotColField("unit");
      setPivotValueField("produced_qty");
      setPivotAgg("SUM");
      setFormulaInput("=SUM(produced_qty)");
      setSearchTerm("");
      setSortCol("");
      setScrollTop(0);
      setActiveTab("grid");
      setLoadingData(false);
      toast.success(`Generated ${count.toLocaleString()} virtualized rows in ${bench.loadTimeMs}ms`);
    }, 20);
  };

  const handleAddComputedColumn = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanName = newColName
      .trim()
      .replace(/[^a-zA-Z0-9_]+/g, "_")
      .replace(/^_+|_+$/g, "");
    if (!cleanName || !newColFormula.trim()) {
      toast.error("Enter both a column name and formula (e.g. =[order_qty] - [delivered_qty])");
      return;
    }
    setComputedColumns((prev) => [
      ...prev.filter((c) => c.name !== cleanName),
      { id: `cc_${Date.now()}`, name: cleanName, formula: newColFormula.trim() },
    ]);
    setNewColName("");
    setNewColFormula("");
    setShowComputedModal(false);
    toast.success(`Added computed column "${cleanName}" across ${baseRows.length.toLocaleString()} rows`);
  };

  const handleExport = (fmt: "parquet" | "jsonl" | "csv" | "xlsx") => {
    if (allColumns.length === 0) {
      toast.error("No data loaded to export");
      return;
    }
    const stamp = new Date().toISOString().slice(0, 10);
    const safeName = (activeKey || datasetName).replace(/[^a-zA-Z0-9_-]+/g, "_").slice(0, 40);
    try {
      if (fmt === "parquet") {
        triggerDownload(exportRowsToParquetBlob(allColumns, filteredRows, safeName), `${safeName}_${stamp}.parquet`);
      } else if (fmt === "jsonl") {
        triggerDownload(exportRowsToJsonlBlob(allColumns, filteredRows), `${safeName}_${stamp}.jsonl`);
      } else if (fmt === "csv") {
        triggerDownload(exportRowsToCsvBlob(allColumns, filteredRows), `${safeName}_${stamp}.csv`);
      } else {
        triggerDownload(exportRowsToXlsxBlob(allColumns, filteredRows, safeName), `${safeName}_${stamp}.xlsx`);
      }
      toast.success(`Exported ${filteredRows.length.toLocaleString()} rows as .${fmt} (RowZero ready)`);
    } catch (err: any) {
      toast.error(`Export failed: ${err?.message || err}`);
    }
  };

  const handleSort = (col: string) => {
    if (sortCol === col) {
      setSortDir((d) => (d === "asc" ? "desc" : "asc"));
    } else {
      setSortCol(col);
      setSortDir("asc");
    }
  };

  const handleApiDatasetImport = async (
    overrideMode?: "preset" | "workbook" | "url",
    overridePresetId?: string,
    targetTab: StudioTab = "pivot"
  ) => {
    const mode = overrideMode || apiImportMode;
    setImportingFromApi(true);
    const t0 = performance.now();
    try {
      const imported = await importDatasetFromRowZeroApi({
        mode,
        presetId: overridePresetId || selectedPresetId,
        workbookId: wbId.trim(),
        tableId: tblId.trim(),
        remoteUrl: remoteDatasetUrl.trim(),
      });
      setActiveKey("");
      setDatasetName(imported.name);
      setDatasetSource("api");
      setBaseColumns(imported.columns);
      setBaseRows(imported.rows);
      setComputedColumns([]);
      setLoadedAt(new Date().toISOString());
      setLoadTimeMs(Math.max(1, Number((performance.now() - t0).toFixed(1))));
      setSearchTerm("");
      setSortCol("");
      setScrollTop(0);

      const numCol =
        imported.columns.find((c) => imported.rows.slice(0, 30).some((r) => typeof r[c] === "number")) ||
        imported.columns[imported.columns.length - 1] ||
        "";
      const txtCol = imported.columns[0] || "";
      const sp = imported.suggestedPivot;
      setPivotRowField(sp?.rowField && imported.columns.includes(sp.rowField) ? sp.rowField : txtCol);
      setPivotColField(sp?.columnField && imported.columns.includes(sp.columnField) ? sp.columnField : "");
      setPivotValueField(sp?.valueField && imported.columns.includes(sp.valueField) ? sp.valueField : numCol);
      setPivotAgg(sp?.aggregation || "SUM");
      if (numCol) setFormulaInput(`=SUM(${numCol})`);

      setCommitTargetTable(imported.recommendedErpTable || "rowzero_imported_datasets");
      setCommitDatasetName(imported.name);
      setActiveTab(targetTab);
      toast.success(
        `Loaded "${imported.name}" (${imported.rows.length.toLocaleString()} rows) via ${imported.source}`
      );
    } catch (err: any) {
      toast.error(err?.message || "RowZero API dataset import failed");
    } finally {
      setImportingFromApi(false);
    }
  };

  const openCommitErpDialog = () => {
    if (baseRows.length === 0) {
      toast.error("Load a dataset first before committing into the ERP.");
      return;
    }
    setCommitDatasetName(datasetName.replace(/\s*\[[^\]]+\]$/, ""));
    setShowCommitErpModal(true);
  };

  const handleCommitDatasetToErp = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!commitDatasetName.trim() || filteredRows.length === 0) return;
    setCommittingToErp(true);
    try {
      const res = await commitDatasetDirectlyToErp({
        targetTable: commitTargetTable,
        datasetName: commitDatasetName.trim(),
        columns: allColumns,
        rows: filteredRows,
      });
      setShowCommitErpModal(false);
      toast.success(
        `Imported ${res.importedCount.toLocaleString()} rows directly into ERP table "${res.targetTable}"!`
      );
      await fetchCatalog();
      if (res.datasetKey) {
        await loadErpDataset(res.datasetKey, true);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to import dataset into ERP");
    } finally {
      setCommittingToErp(false);
    }
  };

  return (
    <div className="space-y-4 max-w-[1600px] mx-auto pb-10">
      {/* Hidden Multi-Format File Picker */}
      <input
        ref={fileInputRef}
        type="file"
        accept=".xlsx,.xls,.csv,.tsv,.txt,.parquet,.jsonl,.ndjson,.json"
        onChange={handleFileImport}
        className="hidden"
      />

      {/* Top Header & Action Ribbon */}
      <div className="bg-slate-900 border border-slate-800 rounded-xl p-5 text-white flex flex-col xl:flex-row xl:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <span className="px-2 py-0.5 rounded bg-blue-600 text-white text-[10px] font-bold uppercase tracking-wider">
              RowZero Engine
            </span>
            <span className="px-2 py-0.5 rounded bg-slate-800 border border-slate-700 text-slate-300 text-[10px] font-semibold">
              Virtualized Big-Data Grid • Parquet / JSONL / XLSX • Live Pivots
            </span>
          </div>
          <h1 className="text-xl font-bold tracking-tight flex items-center gap-2">
            <Table2 size={20} className="text-sky-400" />
            RowZero ERP Spreadsheet &amp; Big-Data Analytics Studio
          </h1>
          <p className="text-xs text-slate-400 max-w-3xl">
            Analyze live ERP datasets or import multi-million-row compatible XLSX, CSV, TSV, Parquet &amp; JSONL files with Excel/RMG formulas, computed columns, and live reactive Pivot Tables.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold transition-colors cursor-pointer"
          >
            <Upload size={14} />
            Import XLSX / CSV / Parquet / JSONL
          </button>

          <button
            type="button"
            onClick={openCommitErpDialog}
            disabled={baseRows.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
          >
            <Database size={14} />
            Import Directly to ERP
          </button>

          {datasetSource === "erp" && activeKey && (
            <button
              type="button"
              onClick={() => loadErpDataset(activeKey)}
              disabled={loadingData}
              className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 text-xs font-bold transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw size={14} className={loadingData ? "animate-spin" : ""} />
              Live Refresh
            </button>
          )}

          <button
            type="button"
            onClick={() => handleLoadBenchmark(50000)}
            disabled={loadingData}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs font-black transition-colors cursor-pointer disabled:opacity-50"
          >
            <Zap size={14} />
            50,000-Row Speed Test
          </button>
        </div>
      </div>

      {/* Active Dataset Strip + Export Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-3.5 flex flex-col lg:flex-row lg:items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2.5 min-w-0">
          <Database size={16} className="text-blue-600 shrink-0" />
          <select
            value={activeKey}
            onChange={(e) => {
              if (e.target.value) loadErpDataset(e.target.value);
            }}
            className="bg-slate-50 border border-slate-300 text-slate-900 text-xs font-bold rounded-lg px-3 py-1.5 max-w-xs focus:outline-none focus:border-blue-600 cursor-pointer"
            aria-label="Select live ERP dataset"
          >
            {!activeKey && <option value="">{datasetName}</option>}
            {catalog.map((d) => (
              <option key={d.key} value={d.key}>
                {d.name} ({d.rowCount.toLocaleString()} rows)
              </option>
            ))}
          </select>

          <span className="text-xs font-mono font-bold text-slate-700 bg-slate-100 border border-slate-200 px-2.5 py-1 rounded-md">
            {filteredRows.length.toLocaleString()} / {baseRows.length.toLocaleString()} rows × {allColumns.length} cols
          </span>
          <span className="text-[11px] font-mono text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-1 rounded-md">
            Loaded in {loadTimeMs}ms
          </span>
          {loadedAt && (
            <span className="text-[11px] text-slate-500 hidden sm:inline">
              Synced: {new Date(loadedAt).toLocaleTimeString()}
            </span>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-1.5 shrink-0">
          <span className="text-[11px] font-bold text-slate-500 uppercase mr-1">Export for RowZero:</span>
          {(["parquet", "jsonl", "csv", "xlsx"] as const).map((fmt) => (
            <button
              key={fmt}
              type="button"
              onClick={() => handleExport(fmt)}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 border border-slate-300 text-[11px] font-bold uppercase transition-colors cursor-pointer"
            >
              <Download size={12} />.{fmt}
            </button>
          ))}
        </div>
      </div>

      {/* Live Formula Bar (RowZero Excel + RMG Functions) */}
      <div className="bg-white border border-slate-200 rounded-xl p-3 space-y-2">
        <div className="flex flex-col md:flex-row md:items-center gap-2">
          <div className="flex items-center gap-1.5 px-2.5 py-1.5 bg-slate-900 text-white rounded-lg text-xs font-mono font-bold shrink-0">
            <Calculator size={14} className="text-sky-400" />
            <span>fx</span>
          </div>
          <input
            type="text"
            value={formulaInput}
            onChange={(e) => setFormulaInput(e.target.value)}
            placeholder='=SUM(order_qty)  or  =EFF(1250, 8.5, 32, 480)  or  =SUMIF(buyer, "H&M", order_qty)'
            className="flex-1 px-3 py-1.5 bg-slate-50 border border-slate-300 rounded-lg text-xs font-mono text-slate-900 focus:bg-white focus:border-blue-600 focus:outline-none"
          />
          <div
            className={cn(
              "px-3 py-1.5 rounded-lg border text-xs font-mono font-bold min-w-[140px] text-right shrink-0",
              formulaEvaluation.isError
                ? "bg-rose-50 border-rose-200 text-rose-700"
                : "bg-emerald-50 border-emerald-200 text-emerald-800"
            )}
          >
            Result: {formulaEvaluation.value || "—"}
          </div>
          <button
            type="button"
            onClick={() => setShowFormulaCatalog((v) => !v)}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-bold shrink-0 cursor-pointer"
          >
            <BookOpen size={13} />
            {showFormulaCatalog ? "Hide Formulas" : "Formula Library"}
          </button>
        </div>

        {/* Quick Formula Presets */}
        <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
          <span className="text-slate-500 font-semibold">Quick Try:</span>
          {[
            `=COUNTA(${allColumns[0] || "id"})`,
            ...(numericSummary ? [`=SUM(${numericSummary.col})`, `=AVERAGE(${numericSummary.col})`, `=MEDIAN(${numericSummary.col})`] : []),
            "=EFF(1250, 8.5, 32, 480)",
            "=DHU(18, 600)",
            "=CMT(14.5, 0.048, 68)",
            "=CHEM(120, 8, 2.5)",
            "=KNITCONS(74, 56, 180, 8)",
          ].map((ex) => (
            <button
              key={ex}
              type="button"
              onClick={() => setFormulaInput(ex)}
              className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-50 hover:text-blue-700 border border-slate-200 font-mono text-[10.5px] text-slate-700 cursor-pointer"
            >
              {ex}
            </button>
          ))}
        </div>

        {showFormulaCatalog && (
          <div className="pt-2 border-t border-slate-200 grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-2 max-h-60 overflow-y-auto">
            {ROWZERO_FORMULA_CATALOG.map((item) => (
              <button
                key={item.name}
                type="button"
                onClick={() => setFormulaInput(item.example)}
                className="text-left p-2 rounded-lg border border-slate-200 hover:border-blue-400 hover:bg-blue-50/40 transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono font-bold text-xs text-slate-900">{item.name}</span>
                  <span className="text-[10px] font-semibold text-slate-500">{item.category}</span>
                </div>
                <div className="text-[10.5px] font-mono text-blue-700 truncate mt-0.5">{item.syntax}</div>
                <div className="text-[10.5px] text-slate-600 mt-0.5 line-clamp-1">{item.description}</div>
              </button>
            ))}
          </div>
        )}
      </div>

      {/* Workspace Mode Tabs */}
      <div className="bg-slate-100 p-1 rounded-xl grid grid-cols-2 md:grid-cols-5 gap-1">
        {[
          { id: "grid" as const, label: "Data Table Grid", sub: "Virtualized + Computed Cols", icon: Table2 },
          { id: "pivot" as const, label: "Pivot Tables & Charts", sub: "Compact / Tabular / Data Table", icon: BarChart3 },
          { id: "datasets" as const, label: `ERP Dataset Library (${catalog.length})`, sub: "Live RBAC-Scoped Tables", icon: Database },
          { id: "api" as const, label: "RowZero API & ERP Import", sub: "Workbook API, Presets & Sync", icon: Globe },
          { id: "import" as const, label: "File Import & Export", sub: "Parquet, JSONL, XLSX, CSV", icon: FileSpreadsheet },
        ].map((tab) => {
          const Icon = tab.icon;
          const active = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveTab(tab.id)}
              className={cn(
                "px-3 py-2.5 rounded-lg text-left flex items-center gap-2.5 transition-colors cursor-pointer",
                active ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900 hover:bg-slate-200/60"
              )}
            >
              <Icon size={16} className={active ? "text-blue-600 shrink-0" : "text-slate-400 shrink-0"} />
              <div className="min-w-0">
                <div className="text-xs font-bold truncate">{tab.label}</div>
                <div className="text-[10.5px] text-slate-500 truncate">{tab.sub}</div>
              </div>
            </button>
          );
        })}
      </div>

      {/* TAB 1: VIRTUALIZED DATA TABLE GRID */}
      {activeTab === "grid" && (
        <div className="bg-white border border-slate-200 rounded-xl overflow-hidden shadow-xs">
          {/* Grid Toolbar */}
          <div className="p-3 border-b border-slate-200 bg-slate-50 flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex flex-wrap items-center gap-2 flex-1">
              <div className="relative flex-1 max-w-sm">
                <Search size={14} className="absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchTerm}
                  onChange={(e) => {
                    setSearchTerm(e.target.value);
                    setScrollTop(0);
                    if (scrollContainerRef.current) scrollContainerRef.current.scrollTop = 0;
                  }}
                  placeholder="Filter across all columns instantly..."
                  className="w-full pl-8 pr-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 focus:outline-none focus:border-blue-600"
                />
              </div>

              <button
                type="button"
                onClick={() => setShowComputedModal(true)}
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <Plus size={13} />
                Add Computed Column
              </button>
            </div>

            {numericSummary && (
              <div className="flex flex-wrap items-center gap-3 text-[11px] font-mono text-slate-700 bg-white border border-slate-200 px-3 py-1.5 rounded-lg">
                <span className="font-bold text-blue-700">{numericSummary.col}:</span>
                <span>SUM {numericSummary.sum.toLocaleString()}</span>
                <span>AVG {numericSummary.avg.toLocaleString()}</span>
                <span>MIN {numericSummary.min.toLocaleString()}</span>
                <span>MAX {numericSummary.max.toLocaleString()}</span>
              </div>
            )}
          </div>

          {/* Active Computed Columns Bar */}
          {computedColumns.length > 0 && (
            <div className="px-3 py-2 bg-blue-50/70 border-b border-blue-200/70 flex flex-wrap items-center gap-2">
              <span className="text-[10.5px] font-bold uppercase text-blue-800">Computed Columns:</span>
              {computedColumns.map((cc) => (
                <span
                  key={cc.id}
                  className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded bg-white border border-blue-200 text-[11px] font-mono text-slate-800"
                >
                  <strong className="text-blue-700">{cc.name}</strong>
                  <span className="text-slate-500">{cc.formula}</span>
                  <button
                    type="button"
                    onClick={() => setComputedColumns((prev) => prev.filter((x) => x.id !== cc.id))}
                    className="text-slate-400 hover:text-rose-600 cursor-pointer"
                    title="Remove computed column"
                  >
                    <X size={12} />
                  </button>
                </span>
              ))}
            </div>
          )}

          {/* Virtualized Scroll Viewport */}
          <div
            ref={scrollContainerRef}
            onScroll={(e) => setScrollTop(e.currentTarget.scrollTop)}
            className="overflow-auto relative"
            style={{ height: `${VIEWPORT_HEIGHT}px` }}
          >
            {loadingData ? (
              <div className="h-full flex items-center justify-center gap-2 text-xs font-semibold text-slate-500">
                <RefreshCw size={16} className="animate-spin text-blue-600" />
                Loading Data Table...
              </div>
            ) : allColumns.length === 0 || filteredRows.length === 0 ? (
              <div className="h-full flex flex-col items-center justify-center text-center p-8 space-y-2">
                <Table2 size={28} className="text-slate-300" />
                <p className="text-sm font-bold text-slate-700">No rows match the current dataset or filter</p>
                <p className="text-xs text-slate-500">
                  Switch ERP datasets above, import a Parquet/CSV/XLSX/JSONL file, or run the 50,000-Row Speed Test.
                </p>
              </div>
            ) : (
              <table className="w-full text-left border-collapse text-xs">
                <thead className="sticky top-0 z-10 bg-slate-100 border-b border-slate-300">
                  <tr>
                    <th className="px-2.5 py-2 text-[10px] font-mono font-bold text-slate-500 border-r border-slate-200 w-14 text-right bg-slate-100">
                      #
                    </th>
                    {allColumns.map((col) => {
                      const isComputed = computedColumns.some((c) => c.name === col);
                      return (
                        <th
                          key={col}
                          onClick={() => handleSort(col)}
                          className={cn(
                            "px-3 py-2 text-[11px] font-bold border-r border-slate-200 whitespace-nowrap cursor-pointer select-none hover:bg-slate-200/70",
                            isComputed ? "bg-blue-50 text-blue-900" : "bg-slate-100 text-slate-800"
                          )}
                        >
                          <div className="inline-flex items-center gap-1.5">
                            <span>{col}</span>
                            <ArrowUpDown
                              size={11}
                              className={sortCol === col ? "text-blue-600" : "text-slate-400"}
                            />
                          </div>
                        </th>
                      );
                    })}
                  </tr>
                </thead>
                <tbody>
                  {topSpacerHeight > 0 && (
                    <tr style={{ height: `${topSpacerHeight}px` }}>
                      <td colSpan={allColumns.length + 1} />
                    </tr>
                  )}
                  {visibleRows.map((row, localIdx) => {
                    const globalIdx = startIndex + localIdx;
                    return (
                      <tr
                        key={globalIdx}
                        style={{ height: `${ROW_HEIGHT}px` }}
                        className={cn(
                          "border-b border-slate-100 hover:bg-blue-50/40",
                          globalIdx % 2 === 1 ? "bg-slate-50/40" : "bg-white"
                        )}
                      >
                        <td className="px-2.5 py-1 text-[10.5px] font-mono text-slate-400 border-r border-slate-200 text-right bg-slate-50/60">
                          {globalIdx + 1}
                        </td>
                        {allColumns.map((col) => {
                          const v = row[col];
                          const isNum = typeof v === "number";
                          const isComputed = computedColumns.some((c) => c.name === col);
                          return (
                            <td
                              key={col}
                              className={cn(
                                "px-3 py-1 border-r border-slate-100 whitespace-nowrap max-w-[240px] truncate",
                                isNum ? "font-mono text-right text-slate-900" : "text-slate-700",
                                isComputed && "bg-blue-50/30 font-semibold text-blue-900"
                              )}
                              title={v === null || v === undefined ? "" : String(v)}
                            >
                              {v === null || v === undefined ? "—" : isNum ? v.toLocaleString() : String(v)}
                            </td>
                          );
                        })}
                      </tr>
                    );
                  })}
                  {bottomSpacerHeight > 0 && (
                    <tr style={{ height: `${bottomSpacerHeight}px` }}>
                      <td colSpan={allColumns.length + 1} />
                    </tr>
                  )}
                </tbody>
              </table>
            )}
          </div>
        </div>
      )}

      {/* TAB 2: REACTIVE PIVOT TABLES & CHARTS (RowZero Compact / Tabular / Data Table Modes) */}
      {activeTab === "pivot" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-4 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">Row Group</label>
              <select
                value={pivotRowField}
                onChange={(e) => setPivotRowField(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                {allColumns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">Column Split (Optional)</label>
              <select
                value={pivotColField}
                onChange={(e) => setPivotColField(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                <option value="">(None — Single Total)</option>
                {allColumns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">Value Column</label>
              <select
                value={pivotValueField}
                onChange={(e) => setPivotValueField(e.target.value)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                {allColumns.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">Aggregation</label>
              <select
                value={pivotAgg}
                onChange={(e) => setPivotAgg(e.target.value as PivotAggregation)}
                className="w-full bg-slate-50 border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs font-semibold text-slate-800"
              >
                {(["SUM", "AVG", "COUNT", "MIN", "MAX", "UNIQUE"] as const).map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
            </div>
            <div>
              <label className="block text-[10.5px] font-bold uppercase text-slate-500 mb-1">RowZero Pivot Mode</label>
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-0.5 rounded-lg">
                {(["compact", "tabular", "datatable"] as const).map((m) => (
                  <button
                    key={m}
                    type="button"
                    onClick={() => setPivotMode(m)}
                    className={cn(
                      "py-1 text-[10.5px] font-bold rounded capitalize cursor-pointer",
                      pivotMode === m ? "bg-slate-900 text-white" : "text-slate-600 hover:text-slate-900"
                    )}
                  >
                    {m === "datatable" ? "Table" : m}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {pivotResult ? (
            <div className="grid grid-cols-1 xl:grid-cols-5 gap-4">
              {/* Pivot Table */}
              <div className="xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
                  <div className="text-xs font-bold text-slate-800">
                    {pivotAgg}({pivotValueField}) by {pivotRowField}
                    {pivotColField ? ` × ${pivotColField}` : ""} ({pivotResult.rows.length} groups)
                  </div>
                  <span className="text-[11px] font-mono font-bold text-blue-700">
                    Grand Total: {pivotResult.grandTotal.toLocaleString()}
                  </span>
                </div>
                <div className="overflow-auto max-h-[420px]">
                  <table className="w-full text-left border-collapse text-xs">
                    <thead className="bg-slate-100 border-b border-slate-200 sticky top-0">
                      <tr>
                        <th className="px-3 py-2 font-bold text-slate-700">{pivotRowField}</th>
                        {pivotMode !== "compact" && (
                          <th className="px-3 py-2 font-bold text-slate-600 text-right">Rows</th>
                        )}
                        {pivotResult.columnKeys.map((ck) => (
                          <th key={ck} className="px-3 py-2 font-bold text-slate-700 text-right whitespace-nowrap">
                            {ck}
                          </th>
                        ))}
                        {pivotColField && (
                          <th className="px-3 py-2 font-bold text-slate-900 text-right bg-slate-200/70">Grand Total</th>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100">
                      {pivotResult.rows.map((pr) => (
                        <tr key={pr.rowKey} className="hover:bg-slate-50">
                          <td className="px-3 py-2 font-semibold text-slate-900">{pr.rowKey}</td>
                          {pivotMode !== "compact" && (
                            <td className="px-3 py-2 text-right font-mono text-slate-500">
                              {pr.recordCount.toLocaleString()}
                            </td>
                          )}
                          {pivotResult.columnKeys.map((ck) => (
                            <td key={ck} className="px-3 py-2 text-right font-mono text-slate-800">
                              {(pr.cells[ck] || 0).toLocaleString()}
                            </td>
                          ))}
                          {pivotColField && (
                            <td className="px-3 py-2 text-right font-mono font-bold text-slate-900 bg-slate-50">
                              {pr.total.toLocaleString()}
                            </td>
                          )}
                        </tr>
                      ))}
                    </tbody>
                    {pivotMode !== "datatable" && (
                      <tfoot className="bg-slate-900 text-white font-mono font-bold">
                        <tr>
                          <td className="px-3 py-2">TOTAL</td>
                          {pivotMode !== "compact" && (
                            <td className="px-3 py-2 text-right">{filteredRows.length.toLocaleString()}</td>
                          )}
                          {pivotResult.columnKeys.map((ck) => (
                            <td key={ck} className="px-3 py-2 text-right">
                              {(pivotResult.columnTotals[ck] || 0).toLocaleString()}
                            </td>
                          ))}
                          {pivotColField && (
                            <td className="px-3 py-2 text-right">{pivotResult.grandTotal.toLocaleString()}</td>
                          )}
                        </tr>
                      </tfoot>
                    )}
                  </table>
                </div>
              </div>

              {/* Synchronized Chart */}
              <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-4 flex flex-col">
                <h3 className="text-xs font-bold text-slate-800 mb-3">
                  Live Synchronized Chart (Top {pivotResult.chartData.length} Groups)
                </h3>
                <div className="flex-1 min-h-[340px]">
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={pivotResult.chartData} margin={{ top: 8, right: 12, left: 0, bottom: 32 }}>
                      <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" vertical={false} />
                      <XAxis dataKey="name" tick={{ fontSize: 10 }} angle={-20} textAnchor="end" interval={0} />
                      <YAxis tick={{ fontSize: 10 }} />
                      <Tooltip />
                      <Legend wrapperStyle={{ fontSize: "11px" }} />
                      <Bar dataKey="Total" fill="#2563eb" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              </div>
            </div>
          ) : (
            <div className="bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              Load a dataset with rows to generate reactive Pivot Tables and synchronized charts.
            </div>
          )}
        </div>
      )}

      {/* TAB 3: ERP DATASET LIBRARY (Inspired by rowzero.com/datasets) */}
      {activeTab === "datasets" && (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {loadingCatalog ? (
            <div className="col-span-full bg-white border border-slate-200 rounded-xl p-10 text-center text-xs text-slate-500">
              Loading live ERP datasets...
            </div>
          ) : (
            catalog.map((ds) => (
              <div
                key={ds.key}
                className={cn(
                  "bg-white border rounded-xl p-4 flex flex-col justify-between gap-3 transition-colors",
                  activeKey === ds.key ? "border-blue-500 ring-1 ring-blue-200" : "border-slate-200 hover:border-slate-300"
                )}
              >
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between gap-2">
                    <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                      {ds.category}
                    </span>
                    <span className="text-[11px] font-mono font-bold text-blue-700">
                      {ds.rowCount.toLocaleString()} rows • {ds.columnCount} cols
                    </span>
                  </div>
                  <h3 className="text-sm font-bold text-slate-900">{ds.name}</h3>
                  <p className="text-xs text-slate-600 leading-relaxed">{ds.description}</p>
                </div>

                <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-2">
                  <span className="text-[10.5px] font-mono text-slate-500">
                    Unit: {ds.module.toUpperCase()}
                  </span>
                  <button
                    type="button"
                    onClick={async () => {
                      await loadErpDataset(ds.key);
                      setActiveTab("grid");
                    }}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold transition-colors cursor-pointer"
                  >
                    Open in Grid
                  </button>
                </div>
              </div>
            ))
          )}
        </div>
      )}

      {/* TAB 4: ROWZERO API SERVICE & DIRECT ERP DATASET IMPORT */}
      {activeTab === "api" && (
        <div className="space-y-4">
          <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
            <div className="space-y-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="px-2 py-0.5 rounded bg-blue-100 text-blue-800 text-[10px] font-bold uppercase">
                  RowZero API Service Module
                </span>
                <span
                  className={cn(
                    "px-2 py-0.5 rounded text-[10px] font-bold uppercase border",
                    apiStatus?.isApiConfigured
                      ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                      : "bg-amber-50 text-amber-800 border-amber-200"
                  )}
                >
                  {apiStatus?.isApiConfigured
                    ? `Live RowZero API Connected (${apiStatus.baseUrl})`
                    : "Preset & Public HTTPS Connectors Active (Set ROWZERO_API_KEY on server for private workbooks)"}
                </span>
              </div>
              <h2 className="text-base font-bold text-slate-900">
                Import Industrial Datasets via RowZero APIs &amp; Visualize in Reactive Pivot Studio
              </h2>
              <p className="text-xs text-slate-600 max-w-3xl">
                Pull structured production datasets from RowZero workbooks, verified HTTPS data feeds, or curated RMG industrial presets, inspect them in the reactive Pivot Studio, and commit rows directly into live ERP tables.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setActiveTab("pivot")}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold cursor-pointer"
              >
                <BarChart3 size={14} />
                Open Pivot Studio
              </button>
              <button
                type="button"
                onClick={openCommitErpDialog}
                disabled={baseRows.length === 0}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
              >
                <Database size={14} />
                Import Directly to ERP
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            {/* Connector Form */}
            <div className="bg-white border border-slate-200 rounded-xl p-5 space-y-4">
              <div className="grid grid-cols-3 gap-1 bg-slate-100 p-1 rounded-lg text-[11px] font-bold">
                {(
                  [
                    { id: "preset", label: "RMG Presets" },
                    { id: "workbook", label: "Workbook API" },
                    { id: "url", label: "HTTPS Feed" },
                  ] as const
                ).map((m) => (
                  <button
                    key={m.id}
                    type="button"
                    onClick={() => setApiImportMode(m.id)}
                    className={cn(
                      "py-1.5 rounded cursor-pointer transition-colors",
                      apiImportMode === m.id ? "bg-white text-slate-900 shadow-xs" : "text-slate-600"
                    )}
                  >
                    {m.label}
                  </button>
                ))}
              </div>

              {apiImportMode === "preset" && (
                <div className="space-y-3">
                  <label className="block text-xs font-bold text-slate-700">Select Industrial Preset</label>
                  <select
                    value={selectedPresetId}
                    onChange={(e) => setSelectedPresetId(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs font-semibold"
                  >
                    {presets.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name} ({p.rowCount} rows)
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {apiImportMode === "workbook" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">RowZero Workbook ID</label>
                    <input
                      type="text"
                      value={wbId}
                      onChange={(e) => setWbId(e.target.value)}
                      placeholder="e.g. wb_rmg_production_2026"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Table / Sheet ID</label>
                    <input
                      type="text"
                      value={tblId}
                      onChange={(e) => setTblId(e.target.value)}
                      placeholder="e.g. tbl_sewing_efficiency"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Authenticates server-side via <code className="bg-slate-100 px-1 rounded">ROWZERO_API_KEY</code> environment variable.
                  </p>
                </div>
              )}

              {apiImportMode === "url" && (
                <div className="space-y-3">
                  <div>
                    <label className="block text-xs font-bold text-slate-700 mb-1">Public HTTPS Dataset URL (CSV / JSON / JSONL)</label>
                    <input
                      type="url"
                      value={remoteDatasetUrl}
                      onChange={(e) => setRemoteDatasetUrl(e.target.value)}
                      placeholder="https://example.com/industrial-dataset.csv"
                      className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                    />
                  </div>
                  <p className="text-[11px] text-slate-500">
                    Fetched server-side with strict HTTPS-only SSRF protection (private networks &amp; metadata IPs blocked).
                  </p>
                </div>
              )}

              <div className="flex flex-col gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => handleApiDatasetImport(apiImportMode, undefined, "pivot")}
                  disabled={importingFromApi}
                  className="w-full py-2.5 px-4 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  <CloudDownload size={14} />
                  {importingFromApi ? "Fetching Dataset..." : "Fetch & Visualize in Pivot Studio"}
                </button>
                <button
                  type="button"
                  onClick={() => handleApiDatasetImport(apiImportMode, undefined, "grid")}
                  disabled={importingFromApi}
                  className="w-full py-2 px-4 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  Fetch &amp; Inspect in Data Table Grid
                </button>
              </div>
            </div>

            {/* Industrial Dataset Presets Catalog (2 cols) */}
            <div className="lg:col-span-2 grid grid-cols-1 md:grid-cols-2 gap-3">
              {presets.map((p) => (
                <div
                  key={p.id}
                  className="bg-white border border-slate-200 rounded-xl p-4 flex flex-col justify-between gap-3"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="px-2 py-0.5 rounded bg-slate-100 text-slate-700 text-[10px] font-bold uppercase">
                        {p.category}
                      </span>
                      <span className="text-[11px] font-mono font-bold text-blue-700">
                        {p.rowCount} rows • {p.columnCount} cols
                      </span>
                    </div>
                    <h3 className="text-sm font-bold text-slate-900">{p.name}</h3>
                    <p className="text-xs text-slate-600 leading-relaxed">{p.description}</p>
                    <div className="text-[11px] font-mono text-emerald-700">
                      Target ERP Table: {p.recommendedErpTable}
                    </div>
                  </div>
                  <div className="flex items-center gap-2 pt-2 border-t border-slate-100">
                    <button
                      type="button"
                      onClick={() => handleApiDatasetImport("preset", p.id, "pivot")}
                      disabled={importingFromApi}
                      className="flex-1 py-1.5 px-3 rounded-lg bg-slate-900 hover:bg-blue-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1 cursor-pointer disabled:opacity-50"
                    >
                      Visualize Pivot <ArrowRight size={12} />
                    </button>
                    <button
                      type="button"
                      onClick={async () => {
                        await handleApiDatasetImport("preset", p.id, "grid");
                        setShowCommitErpModal(true);
                      }}
                      disabled={importingFromApi}
                      className="py-1.5 px-3 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                    >
                      Import to ERP
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: MULTI-FORMAT IMPORT & ROWZERO.COM SYNC GUIDE */}
      {activeTab === "import" && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Upload size={18} className="text-blue-600" />
              Direct Multi-Format Data Import (Browser Native)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Import large industrial files directly into the virtualized Data Table without uploading sensitive buyer files to third-party servers. Supports Apache Parquet (`.parquet`), JSON Lines (`.jsonl`), Excel (`.xlsx`), CSV, TSV, TXT, and JSON.
            </p>
            <div
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-300 hover:border-blue-500 bg-slate-50 hover:bg-blue-50/30 rounded-xl p-8 text-center cursor-pointer transition-colors"
            >
              <FileSpreadsheet size={32} className="mx-auto text-blue-600 mb-2" />
              <div className="text-sm font-bold text-slate-800">Click to select XLSX, CSV, TSV, Parquet, or JSONL</div>
              <div className="text-xs text-slate-500 mt-1">
                Instant columnar parsing + automatic Pivot Table &amp; Formula Bar activation
              </div>
            </div>
            <div className="grid grid-cols-3 gap-2 text-center text-[11px] font-mono font-bold text-slate-700">
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">.PARQUET (Columnar)</div>
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">.JSONL / .NDJSON</div>
              <div className="p-2 bg-slate-50 border border-slate-200 rounded-lg">.XLSX / .CSV / .TSV</div>
            </div>
          </div>

          <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-4">
            <h2 className="text-base font-bold text-slate-900 flex items-center gap-2">
              <Layers size={18} className="text-emerald-600" />
              Open Live ERP Datasets in RowZero Free ($0)
            </h2>
            <p className="text-xs text-slate-600 leading-relaxed">
              Need 10M+ row external analytics in RowZero Cloud? Export any active ERP dataset above as <strong>.parquet</strong> or <strong>.jsonl</strong> (up to 5 GB supported on RowZero Free $0 tier) and import directly into RowZero with full schema preservation.
            </p>
            <ol className="space-y-2.5 text-xs text-slate-700">
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Select any unit dataset (Orders, Sewing Efficiency, 3-Shift Wash, Transfer Logs, or Buyer Data Bank) from the top selector.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>Click <strong>.parquet</strong> or <strong>.jsonl</strong> in the Export bar to download a compressed columnar package.</span>
              </li>
              <li className="flex items-start gap-2">
                <CheckCircle2 size={15} className="text-emerald-600 shrink-0 mt-0.5" />
                <span>In RowZero (`Data -&gt; Import from File`), drop the `.parquet` file to unlock instant pivot tables &amp; multi-million-row formulas.</span>
              </li>
            </ol>
            <div className="flex flex-wrap gap-2 pt-2">
              <a
                href="https://rowzero.com/docs/data-import"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold"
              >
                RowZero Data Import Docs <ExternalLink size={12} />
              </a>
              <a
                href="https://rowzero.com/datasets"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold"
              >
                RowZero Datasets <ExternalLink size={12} />
              </a>
            </div>
          </div>
        </div>
      )}

      {/* Add Computed Column Modal */}
      {showComputedModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900">Add RowZero Computed Column</h3>
              <button
                type="button"
                onClick={() => setShowComputedModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleAddComputedColumn} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Column Name</label>
                <input
                  type="text"
                  value={newColName}
                  onChange={(e) => setNewColName(e.target.value)}
                  placeholder="e.g. balance_qty or delivery_pct"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">
                  Row Formula (wrap column names in <code className="bg-slate-100 px-1 rounded">[col_name]</code>)
                </label>
                <input
                  type="text"
                  value={newColFormula}
                  onChange={(e) => setNewColFormula(e.target.value)}
                  placeholder="e.g. =[order_qty] - [delivered_qty]  or  =IF([wip] > 500, &quot;Alert&quot;, &quot;OK&quot;)"
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-mono"
                  required
                />
              </div>
              <div>
                <div className="text-[10.5px] font-bold text-slate-500 uppercase mb-1">Click column to insert:</div>
                <div className="flex flex-wrap gap-1 max-h-24 overflow-y-auto">
                  {baseColumns.map((col) => (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setNewColFormula((f) => `${f}${f ? " " : "="}[${col}]`)}
                      className="px-2 py-0.5 rounded bg-slate-100 hover:bg-blue-100 text-slate-700 text-[10.5px] font-mono cursor-pointer"
                    >
                      [{col}]
                    </button>
                  ))}
                </div>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowComputedModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-2 rounded-lg bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold cursor-pointer"
                >
                  Apply Computed Column
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Directly into ERP Modal */}
      {showCommitErpModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/50 flex items-center justify-center p-4">
          <div className="bg-white border border-slate-200 rounded-2xl max-w-lg w-full p-5 shadow-xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <h3 className="text-sm font-bold text-slate-900 flex items-center gap-2">
                <Database size={16} className="text-emerald-600" />
                Import Industrial Dataset Directly into ERP
              </h3>
              <button
                type="button"
                onClick={() => setShowCommitErpModal(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-500 cursor-pointer"
              >
                <X size={16} />
              </button>
            </div>
            <form onSubmit={handleCommitDatasetToErp} className="space-y-3">
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Dataset Name</label>
                <input
                  type="text"
                  value={commitDatasetName}
                  onChange={(e) => setCommitDatasetName(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold"
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-700 mb-1">Target ERP Database Collection</label>
                <select
                  value={commitTargetTable}
                  onChange={(e) => setCommitTargetTable(e.target.value as DirectErpTargetTable)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs font-semibold bg-slate-50"
                >
                  <option value="rowzero_imported_datasets">Custom RowZero Dataset Library (Persisted Table)</option>
                  <option value="erp_orders">Order Master &amp; Combo Position (erp_orders)</option>
                  <option value="sewing_line_logs">Garments Line-Wise Sewing Logs (sewing_line_logs)</option>
                  <option value="erp_suite_records">Multi-Unit Industrial ERP Suite Ledger (erp_suite_records)</option>
                </select>
              </div>
              <div className="p-3 rounded-lg bg-slate-50 border border-slate-200 text-xs text-slate-700">
                Ready to commit <strong>{Math.min(filteredRows.length, 2000).toLocaleString()}</strong> filtered rows across{" "}
                <strong>{allColumns.length}</strong> columns directly into the server ERP database.
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowCommitErpModal(false)}
                  className="px-3.5 py-2 rounded-lg border border-slate-300 text-xs font-bold text-slate-700 cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={committingToErp}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold cursor-pointer disabled:opacity-50"
                >
                  {committingToErp ? "Importing into ERP..." : "Commit Directly to ERP"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
