import React, { lazy, Suspense, useMemo, useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  Download,
  FileSpreadsheet,
  Layers,
  Loader2,
  Plus,
  RefreshCw,
  RotateCcw,
  Scissors,
  Search,
  Table2,
  Trash2,
  Truck,
  X,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { useAuth } from "../contexts/AuthContext";
import type {
  RegisterLedgerRow,
  ReportKey,
  ReportRegisterPayload,
  SewingAggregateRow,
} from "../server/reportRegisterEngine";
import type { ReportDatasetInput } from "./RowZeroStudio";

const RowZeroStudio = lazy(() => import("./RowZeroStudio"));

type SewingViewMode = "unit" | "floor" | "line" | "buyer" | "raw";
type RegisterWorkspaceMode = "register" | "rowzero";

const REPORT_GROUPS: Array<{
  group: string;
  icon: React.ComponentType<{ className?: string }>;
  items: Array<{ key: ReportKey; label: string }>;
}> = [
  {
    group: "1. Fabric",
    icon: Layers,
    items: [
      { key: "fabric_receive", label: "1.1 Fabric Receive" },
      { key: "dyeing", label: "1.2 Dyeing (Greige / Dyed)" },
    ],
  },
  {
    group: "2. Production",
    icon: Scissors,
    items: [
      { key: "cutting", label: "2.1 Cutting" },
      { key: "print", label: "2.2 Print & Embroidery" },
      { key: "wash", label: "2.3 Wash (Recv / Deliv / Bal)" },
      { key: "input", label: "2.4 Input" },
      { key: "sewing", label: "2.5 Sewing (Eff · NPT · HP · EOD)" },
      { key: "poly", label: "2.6 Poly & Finishing" },
    ],
  },
  {
    group: "3. Subcontract & Reverse",
    icon: RotateCcw,
    items: [
      { key: "subcontract", label: "3.1 Subcontract Vendor Ledger" },
      { key: "reverse_flow", label: "3.2 Reverse Flow & Rework" },
    ],
  },
  {
    group: "4. Logistic",
    icon: Truck,
    items: [
      { key: "carton", label: "4.1 Carton & Packing" },
      { key: "shipment", label: "4.2 Shipment" },
    ],
  },
];

function downloadCsv(filename: string, headers: string[], rows: (string | number)[][]) {
  const esc = (v: string | number) => `"${String(v ?? "").replace(/"/g, '""')}"`;
  const csv = [headers.map(esc).join(","), ...rows.map((r) => r.map(esc).join(","))].join("\n");
  const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

function statusBadge(status: string): string {
  const s = status.toLowerCase();
  if (s.includes("close") || s.includes("complete") || s.includes("full")) {
    return "bg-emerald-50 text-emerald-800 border-emerald-200";
  }
  if (s.includes("stuck") || s.includes("reject") || s.includes("block")) {
    return "bg-rose-50 text-rose-800 border-rose-200";
  }
  if (s.includes("partial") || s.includes("running") || s.includes("progress")) {
    return "bg-blue-50 text-blue-800 border-blue-200";
  }
  return "bg-amber-50 text-amber-800 border-amber-200";
}

export default function ReportRegister() {
  const queryClient = useQueryClient();
  const [searchParams, setSearchParams] = useSearchParams();
  const { isSuperAdmin, isAdmin, canEditModule } = useAuth();
  const canWriteSewing = isSuperAdmin || canEditModule("garments") || canEditModule("core");
  const canDeleteSewing = isSuperAdmin || isAdmin;

  const today = new Date().toISOString().slice(0, 10);
  const monthAgo = new Date(Date.now() - 30 * 86400000).toISOString().slice(0, 10);

  const viewMode: RegisterWorkspaceMode = searchParams.get("view") === "rowzero" ? "rowzero" : "register";
  const setViewMode = (mode: RegisterWorkspaceMode) => {
    const next = new URLSearchParams(searchParams);
    if (mode === "rowzero") {
      next.set("view", "rowzero");
    } else {
      next.delete("view");
    }
    setSearchParams(next, { replace: true });
  };

  const [activeReport, setActiveReport] = useState<ReportKey>("sewing");
  const [sewingView, setSewingView] = useState<SewingViewMode>("unit");
  const [fromDate, setFromDate] = useState(monthAgo);
  const [toDate, setToDate] = useState(today);
  const [buyerFilter, setBuyerFilter] = useState("");
  const [unitFilter, setUnitFilter] = useState("");
  const [showAddModal, setShowAddModal] = useState(false);
  const [saving, setSaving] = useState(false);

  const [draft, setDraft] = useState({
    date: today,
    unitName: "INCTL",
    floorName: "Floor-A",
    lineNo: "Line-01",
    buyer: "H&M",
    orderRef: "",
    styleNo: "",
    target: 2200,
    actualOk: 2150,
    actualReject: 12,
    defectQty: 24,
    smv: 6.95,
    workHours: 10,
    operators: 44,
    helpers: 11,
    layouts: 1,
    refeedingCount: 0,
    targetEffPct: 72,
    cuttingDelayMin: 0,
    inputNotAvailMin: 0,
    machineBreakdownMin: 30,
    newStyleLayoutMin: 0,
    fabricFaultMin: 0,
    printDelayMin: 0,
    electricityOffMin: 0,
    refeedingMin: 0,
    otherNptMin: 0,
    otOperatorHrs: 20,
    otHelperHrs: 5,
  });

  const { data, isLoading, isFetching, refetch } = useQuery<ReportRegisterPayload>({
    queryKey: ["report-register", fromDate, toDate, buyerFilter, unitFilter],
    queryFn: () =>
      api.getReportRegister({
        from: fromDate,
        to: toDate,
        buyer: buyerFilter || undefined,
        unit: unitFilter || undefined,
      }),
  });

  const activeReportLabel = useMemo(() => {
    for (const g of REPORT_GROUPS) {
      const hit = g.items.find((i) => i.key === activeReport);
      if (hit) return `${g.group} > ${hit.label}`;
    }
    return "Report Register";
  }, [activeReport]);

  const sewingRows: SewingAggregateRow[] = useMemo(() => {
    if (!data?.sewing) return [];
    if (sewingView === "unit") return data.sewing.byUnit;
    if (sewingView === "floor") return data.sewing.byFloor;
    if (sewingView === "line") return data.sewing.byLine;
    if (sewingView === "buyer") return data.sewing.byBuyer;
    return [];
  }, [data?.sewing, sewingView]);

  const activeLedgerRows: RegisterLedgerRow[] = useMemo(() => {
    if (!data?.ledgers || activeReport === "sewing") return [];
    return data.ledgers[activeReport] || [];
  }, [activeReport, data?.ledgers]);

  const ledgerSummary = useMemo(() => {
    return activeLedgerRows.reduce(
      (acc, r) => ({
        req: acc.req + r.requiredQty,
        iss: acc.iss + r.issuedQty,
        transit: acc.transit + r.inTransitQty,
        recv: acc.recv + r.receivedQty,
        rej: acc.rej + r.rejectReworkQty,
        bal: acc.bal + r.balanceQty,
      }),
      { req: 0, iss: 0, transit: 0, recv: 0, rej: 0, bal: 0 }
    );
  }, [activeLedgerRows]);

  // Expose all 12 live filtered Report Register tables as native RowZero Studio datasets
  const reportDatasets: ReportDatasetInput[] = useMemo(() => {
    if (!data) return [];
    const list: ReportDatasetInput[] = [];

    for (const grp of REPORT_GROUPS) {
      for (const item of grp.items) {
        if (item.key === "sewing") {
          if (sewingView === "raw") {
            const rawLogs = data.sewing?.rawLogs || [];
            list.push({
              id: "sewing",
              name: "2.5 Sewing — Daily Line Logs",
              category: grp.group,
              columns: [
                "date",
                "unitName",
                "floorName",
                "lineNo",
                "buyer",
                "styleNo",
                "target",
                "actualOk",
                "actualReject",
                "defectQty",
                "smv",
                "workHours",
                "operators",
                "helpers",
                "totalNptMin",
                "otOperatorHrs",
                "otHelperHrs",
              ],
              rows: rawLogs.map((l) => ({
                date: l.date,
                unitName: l.unitName,
                floorName: l.floorName,
                lineNo: l.lineNo,
                buyer: l.buyer,
                styleNo: l.styleNo || "",
                target: l.target,
                actualOk: l.actualOk,
                actualReject: l.actualReject,
                defectQty: l.defectQty,
                smv: l.smv,
                workHours: l.workHours,
                operators: l.operators,
                helpers: l.helpers,
                totalNptMin:
                  l.cuttingDelayMin +
                  l.inputNotAvailMin +
                  l.machineBreakdownMin +
                  l.newStyleLayoutMin +
                  l.fabricFaultMin +
                  l.printDelayMin +
                  l.electricityOffMin +
                  l.refeedingMin +
                  l.otherNptMin,
                otOperatorHrs: l.otOperatorHrs,
                otHelperHrs: l.otHelperHrs,
              })),
              suggestedPivot: {
                rowField: "buyer",
                columnField: "unitName",
                valueField: "actualOk",
                aggregation: "SUM",
              },
              suggestedComputedColumns: [
                { name: "achv_pct", formula: "=ROUND(IF([target] > 0, ([actualOk] / [target]) * 100, 0), 1)" },
              ],
            });
          } else {
            list.push({
              id: "sewing",
              name: `2.5 Sewing (${sewingView.toUpperCase()}-Wise)`,
              category: grp.group,
              columns: [
                "groupKey",
                "target",
                "actualProd",
                "devProd",
                "achvPct",
                "targetEffPct",
                "actualEffPct",
                "smvWeighted",
                "avgWorkHour",
                "usedOperator",
                "usedHelper",
                "nptMin",
                "machineBreakdownMin",
                "inputNotAvailMin",
                "actualOk",
                "actualReject",
                "defectQty",
                "rejectPct",
                "backlogPcs",
                "otOperatorHrs",
                "otHelperHrs",
              ],
              rows: sewingRows.map((r) => ({
                groupKey: r.groupKey,
                target: r.target,
                actualProd: r.actualProd,
                devProd: r.devProd,
                achvPct: Number(r.achvPct.toFixed(2)),
                targetEffPct: Number(r.targetEffPct.toFixed(2)),
                actualEffPct: Number(r.actualEffPct.toFixed(2)),
                smvWeighted: Number(r.smvWeighted.toFixed(2)),
                avgWorkHour: Number(r.avgWorkHour.toFixed(2)),
                usedOperator: r.usedOperator,
                usedHelper: r.usedHelper,
                nptMin: r.nptMin,
                machineBreakdownMin: r.machineBreakdownMin,
                inputNotAvailMin: r.inputNotAvailMin,
                actualOk: r.actualOk,
                actualReject: r.actualReject,
                defectQty: r.defectQty,
                rejectPct: Number(r.rejectPct.toFixed(2)),
                backlogPcs: r.backlogPcs,
                otOperatorHrs: r.otOperatorHrs,
                otHelperHrs: r.otHelperHrs,
              })),
              suggestedPivot: {
                rowField: "groupKey",
                valueField: "actualProd",
                aggregation: "SUM",
              },
            });
          }
        } else {
          const rows = data.ledgers?.[item.key] || [];
          list.push({
            id: item.key,
            name: item.label,
            category: grp.group,
            columns: [
              "date",
              "orderRef",
              "buyer",
              "styleNo",
              "unitOrVendor",
              "uom",
              "requiredQty",
              "issuedQty",
              "inTransitQty",
              "receivedQty",
              "rejectReworkQty",
              "balanceQty",
              "agingDays",
              "status",
              "remarks",
            ],
            rows: rows.map((r) => ({
              date: r.date,
              orderRef: r.orderRef,
              buyer: r.buyer,
              styleNo: r.styleNo,
              unitOrVendor: r.unitOrVendor,
              uom: r.uom,
              requiredQty: r.requiredQty,
              issuedQty: r.issuedQty,
              inTransitQty: r.inTransitQty,
              receivedQty: r.receivedQty,
              rejectReworkQty: r.rejectReworkQty,
              balanceQty: r.balanceQty,
              agingDays: r.agingDays,
              status: r.status,
              remarks: r.remarks || "",
            })),
            suggestedPivot: {
              rowField: "buyer",
              columnField: "status",
              valueField: "receivedQty",
              aggregation: "SUM",
            },
          });
        }
      }
    }
    return list;
  }, [data, sewingView, sewingRows]);

  const activeReportDataset = useMemo(
    () => reportDatasets.find((d) => d.id === activeReport) || reportDatasets[0] || null,
    [reportDatasets, activeReport]
  );

  const handleCreateSewingLog = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await api.createSewingLineLog(draft);
      toast.success("Sewing line efficiency log saved");
      setShowAddModal(false);
      await queryClient.invalidateQueries({ queryKey: ["report-register"] });
    } catch (err: any) {
      toast.error(err?.message || "Failed to save log");
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteSewingLog = async (id: string) => {
    try {
      await api.deleteSewingLineLog(id);
      toast.success("Log deleted");
      await queryClient.invalidateQueries({ queryKey: ["report-register"] });
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  const exportSewingMainCsv = () => {
    const totals = data?.sewing?.totals;
    const list = totals ? [...sewingRows, totals] : sewingRows;
    downloadCsv(
      `Sewing_${sewingView}_${fromDate}_to_${toDate}.csv`,
      [
        "Group",
        "Target",
        "Acv.Prod",
        "Dev.Prod",
        "Achv.%",
        "Tar.Eff%",
        "Act.Eff%",
        "SMV",
        "Avg Work Hr",
        "Operators",
        "Helpers",
        "Layouts",
        "Refeeding",
        "NPT(min)",
        "Cutting Delay",
        "Input Not Avail",
        "Machine Breakdown",
        "New Style Layout",
        "Fabric Fault",
        "Print Delay",
        "Refeeding Min",
        "Other NPT",
        "OT.Opr",
        "OT.Hlpr",
      ],
      list.map((r) => [
        r.groupKey,
        r.target,
        r.actualProd,
        r.devProd,
        `${r.achvPct}%`,
        `${r.targetEffPct}%`,
        `${r.actualEffPct}%`,
        r.smvWeighted,
        r.avgWorkHour,
        r.usedOperator,
        r.usedHelper,
        r.numberOfLayout,
        r.numberOfRefeeding,
        r.nptMin,
        r.cuttingDelayMin,
        r.inputNotAvailMin,
        r.machineBreakdownMin,
        r.newStyleLayoutMin,
        r.fabricFaultMin,
        r.printDelayMin,
        r.refeedingMin,
        r.otherNptMin,
        r.otOperatorHrs,
        r.otHelperHrs,
      ])
    );
  };

  const exportLedgerCsv = () => {
    downloadCsv(
      `Report_${activeReport}_${fromDate}_to_${toDate}.csv`,
      [
        "Date",
        "Order Ref",
        "Buyer",
        "Style",
        "Unit / Vendor",
        "UOM",
        "Required",
        "Issued",
        "In-Transit",
        "Received",
        "Reject/Rework",
        "Balance",
        "Aging (Days)",
        "Status",
        "Remarks",
      ],
      activeLedgerRows.map((r) => [
        r.date,
        r.orderRef,
        r.buyer,
        r.styleNo,
        r.unitOrVendor,
        r.uom,
        r.requiredQty,
        r.issuedQty,
        r.inTransitQty,
        r.receivedQty,
        r.rejectReworkQty,
        r.balanceQty,
        r.agingDays,
        r.status,
        r.remarks || "",
      ])
    );
  };

  return (
    <div className="space-y-4">
      {/* TOP BAR: DATE RANGE + FILTERS + WORKSPACE MODE SWITCHER */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <FileSpreadsheet className="w-5 h-5 text-blue-700" />
              <h1 className="text-lg font-extrabold text-slate-900">Report Register</h1>
              <span className="text-xs font-bold px-2 py-0.5 rounded bg-slate-100 text-slate-700 border border-slate-300">
                {activeReportLabel}
              </span>
            </div>
            <p className="text-xs text-slate-600 mt-0.5">
              12 Factory Reports + Integrated RowZero Free Studio (Spreadsheet, 50+ Formulas, Multi-Sheet Workbook &amp; Live Pivots)
            </p>
          </div>

          {/* Standard Register vs RowZero Studio Switcher */}
          <div className="inline-flex items-center bg-slate-100 p-1 rounded-xl border border-slate-200">
            <button
              type="button"
              onClick={() => setViewMode("register")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === "register"
                  ? "bg-white text-slate-900 shadow-xs"
                  : "text-slate-600 hover:text-slate-900"
              }`}
            >
              <FileSpreadsheet className="w-3.5 h-3.5 text-blue-600" />
              Standard Register
            </button>
            <button
              type="button"
              onClick={() => setViewMode("rowzero")}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1.5 transition-colors cursor-pointer ${
                viewMode === "rowzero"
                  ? "bg-slate-900 text-white shadow-xs"
                  : "text-slate-700 hover:text-slate-900"
              }`}
            >
              <Table2 className="w-3.5 h-3.5 text-sky-400" />
              RowZero Studio
            </button>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2.5 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-2">
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-600">From:</span>
              <input
                type="date"
                value={fromDate}
                onChange={(e) => setFromDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs"
              />
            </div>
            <div className="flex items-center gap-1.5 text-xs">
              <span className="font-bold text-slate-600">To:</span>
              <input
                type="date"
                value={toDate}
                onChange={(e) => setToDate(e.target.value)}
                className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-slate-900 font-mono text-xs"
              />
            </div>
            <div className="relative">
              <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={buyerFilter}
                onChange={(e) => setBuyerFilter(e.target.value)}
                placeholder="Buyer / Order Ref..."
                className="pl-8 pr-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 w-40"
              />
            </div>
            <input
              type="text"
              value={unitFilter}
              onChange={(e) => setUnitFilter(e.target.value)}
              placeholder="Unit / Vendor..."
              className="px-2.5 py-1.5 rounded-lg border border-slate-300 bg-white text-xs text-slate-900 w-32"
            />
            <button
              type="button"
              onClick={() => refetch()}
              className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${isFetching ? "animate-spin" : ""}`} /> Search
            </button>
          </div>
          {viewMode === "rowzero" && (
            <span className="text-[11px] font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2.5 py-1 rounded-md">
              Live Filters Synced with RowZero Studio
            </span>
          )}
        </div>
      </div>

      {viewMode === "rowzero" ? (
        <Suspense
          fallback={
            <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> Loading RowZero Analytics Studio...
            </div>
          }
        >
          <RowZeroStudio
            embedded
            activeReportDataset={activeReportDataset}
            reportDatasets={reportDatasets}
            onSelectReportId={(id) => setActiveReport(id as ReportKey)}
          />
        </Suspense>
      ) : (
      /* MAIN TWO-PANE REGISTER LAYOUT */
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT REGISTER MENU (Screen 2 Style + Wash, Dyeing, Subcontract, Reverse Flow) */}
        <aside className="xl:col-span-3 bg-white border border-slate-200 rounded-xl overflow-hidden">
          <div className="px-3.5 py-2.5 bg-slate-900 text-white text-xs font-extrabold uppercase tracking-wider flex items-center justify-between">
            <span>Report Directory</span>
            <span className="font-mono text-[10px] text-slate-300">12 Reports</span>
          </div>
          <div className="divide-y divide-slate-200">
            {REPORT_GROUPS.map((grp) => {
              const Icon = grp.icon;
              return (
                <div key={grp.group} className="p-2">
                  <div className="flex items-center gap-1.5 px-2 py-1 text-[11px] font-extrabold uppercase tracking-wider text-slate-700">
                    <Icon className="w-3.5 h-3.5 text-blue-700" />
                    <span>{grp.group}</span>
                  </div>
                  <div className="mt-1 space-y-0.5">
                    {grp.items.map((item) => {
                      const isActive = activeReport === item.key;
                      const count = data?.counts?.[item.key] ?? 0;
                      return (
                        <button
                          key={item.key}
                          type="button"
                          onClick={() => setActiveReport(item.key)}
                          className={`w-full flex items-center justify-between px-2.5 py-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                            isActive
                              ? "bg-blue-600 text-white font-bold"
                              : "text-slate-800 hover:bg-slate-100"
                          }`}
                        >
                          <span className="truncate">{item.label}</span>
                          <span
                            className={`ml-2 px-1.5 py-0.5 rounded text-[10px] font-mono font-bold ${
                              isActive
                                ? "bg-blue-800 text-white"
                                : "bg-slate-200 text-slate-800"
                            }`}
                          >
                            {count}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                </div>
              );
            })}
          </div>
        </aside>

        {/* RIGHT ACTIVE REPORT WORKSPACE */}
        <main className="xl:col-span-9 space-y-4 min-w-0">
          {isLoading && !data ? (
            <div className="bg-white border border-slate-200 rounded-xl p-12 flex items-center justify-center gap-2 text-sm text-slate-600">
              <Loader2 className="w-5 h-5 animate-spin text-blue-600" /> Loading report register...
            </div>
          ) : activeReport === "sewing" ? (
            /* ================================================================
               2.5 SEWING REPORT (Screen 3: Unit/Floor/Line/Buyer + NPT + HP + EOD)
               ================================================================ */
            <div className="space-y-4">
              {/* Sub-tabs + Add Entry + Export */}
              <div className="bg-white border border-slate-200 rounded-xl p-3 flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1">
                  {(
                    [
                      { id: "unit", label: "A. Unit-Wise Sewing" },
                      { id: "floor", label: "B. Floor-Wise Sewing" },
                      { id: "line", label: "C. Line-Wise Sewing" },
                      { id: "buyer", label: "D. Buyer-Wise Sewing" },
                      { id: "raw", label: `E. Daily Line Logs (${data?.sewing?.rawLogs?.length || 0})` },
                    ] as Array<{ id: SewingViewMode; label: string }>
                  ).map((t) => (
                    <button
                      key={t.id}
                      type="button"
                      onClick={() => setSewingView(t.id)}
                      className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-colors cursor-pointer ${
                        sewingView === t.id
                          ? "bg-sky-600 text-white"
                          : "bg-slate-200/80 text-slate-800 hover:bg-slate-300/80"
                      }`}
                    >
                      {t.label}
                    </button>
                  ))}
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setViewMode("rowzero")}
                    className="px-3 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold flex items-center gap-1.5 cursor-pointer"
                  >
                    <Table2 className="w-3.5 h-3.5" /> Analyze in RowZero
                  </button>
                  {canWriteSewing && (
                    <button
                      type="button"
                      onClick={() => setShowAddModal(true)}
                      className="px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" /> Log Line Output
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={exportSewingMainCsv}
                    className="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" /> Export CSV
                  </button>
                </div>
              </div>

              {sewingView === "raw" ? (
                /* Raw Daily Line Logs Table with Delete */
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-4 py-2.5 bg-slate-900 text-white text-xs font-extrabold uppercase tracking-wider">
                    Daily Sewing Line Entry Register
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full text-xs border-collapse">
                      <thead>
                        <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                          <th className="px-3 py-2 text-left">Date</th>
                          <th className="px-3 py-2 text-left">Unit / Floor / Line</th>
                          <th className="px-3 py-2 text-left">Buyer / Style</th>
                          <th className="px-2.5 py-2 text-right">Target</th>
                          <th className="px-2.5 py-2 text-right">Ok</th>
                          <th className="px-2.5 py-2 text-right">Rej</th>
                          <th className="px-2.5 py-2 text-right">Def</th>
                          <th className="px-2.5 py-2 text-right">SMV</th>
                          <th className="px-2.5 py-2 text-right">Opr/Hlp</th>
                          <th className="px-2.5 py-2 text-right">NPT(m)</th>
                          {canDeleteSewing && <th className="px-2.5 py-2 text-center">Del</th>}
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                        {(data?.sewing?.rawLogs || []).map((log) => {
                          const totalNpt =
                            log.cuttingDelayMin +
                            log.inputNotAvailMin +
                            log.machineBreakdownMin +
                            log.newStyleLayoutMin +
                            log.fabricFaultMin +
                            log.printDelayMin +
                            log.electricityOffMin +
                            log.refeedingMin +
                            log.otherNptMin;
                          return (
                            <tr key={log.id} className="hover:bg-slate-50">
                              <td className="px-3 py-2">{log.date}</td>
                              <td className="px-3 py-2 font-sans font-bold text-slate-900">
                                {log.unitName} · {log.floorName} · {log.lineNo}
                              </td>
                              <td className="px-3 py-2 font-sans text-slate-800">
                                {log.buyer} {log.styleNo ? `(${log.styleNo})` : ""}
                              </td>
                              <td className="px-2.5 py-2 text-right">{log.target.toLocaleString()}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-emerald-800">
                                {log.actualOk.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2 text-right text-rose-700">{log.actualReject}</td>
                              <td className="px-2.5 py-2 text-right text-amber-800">{log.defectQty}</td>
                              <td className="px-2.5 py-2 text-right">{log.smv}</td>
                              <td className="px-2.5 py-2 text-right">
                                {log.operators}/{log.helpers}
                              </td>
                              <td className="px-2.5 py-2 text-right font-bold text-rose-700">{totalNpt}</td>
                              {canDeleteSewing && (
                                <td className="px-2.5 py-2 text-center">
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteSewingLog(log.id)}
                                    className="p-1 rounded hover:bg-rose-100 text-rose-700 cursor-pointer"
                                    title="Delete entry"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </td>
                              )}
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                </div>
              ) : (
                <>
                  {/* SECTION 1: MAIN SEWING EFFICIENCY & NPT BREAKDOWN (Screen 3 Top Table) */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-4 py-2.5 bg-sky-700 text-white flex items-center justify-between">
                      <span className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                        <Activity className="w-4 h-4" />
                        {sewingView.toUpperCase()}-WISE SEWING EFFICIENCY & NPT BREAKDOWN
                      </span>
                      <span className="text-[11px] font-mono text-sky-100">
                        {sewingRows.length} Groups
                      </span>
                    </div>
                    <div className="overflow-x-auto">
                      <table className="w-full text-xs border-collapse">
                        <thead>
                          <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                            <th className="px-3 py-2 text-left sticky left-0 bg-slate-100 border-r border-slate-200">
                              Unit / Group
                            </th>
                            <th className="px-2.5 py-2 text-right">Target</th>
                            <th className="px-2.5 py-2 text-right">Acv.Prod</th>
                            <th className="px-2.5 py-2 text-right">Dev.Prod</th>
                            <th className="px-2.5 py-2 text-right">Achv.%</th>
                            <th className="px-2.5 py-2 text-right">Tar.Eff</th>
                            <th className="px-2.5 py-2 text-right">Act.Eff</th>
                            <th className="px-2.5 py-2 text-right">SMV</th>
                            <th className="px-2.5 py-2 text-right">Work Hr</th>
                            <th className="px-2.5 py-2 text-right">Opr</th>
                            <th className="px-2.5 py-2 text-right">Hlpr</th>
                            <th className="px-2.5 py-2 text-right">Layout</th>
                            <th className="px-2.5 py-2 text-right bg-rose-50 text-rose-900">NPT(min)</th>
                            <th className="px-2.5 py-2 text-right">M/C Brk</th>
                            <th className="px-2.5 py-2 text-right">No Input</th>
                            <th className="px-2.5 py-2 text-right">New Layout</th>
                            <th className="px-2.5 py-2 text-right">Cut/Fab/Prt</th>
                            <th className="px-2.5 py-2 text-right">Refeed</th>
                            <th className="px-2.5 py-2 text-right">OT.Opr</th>
                            <th className="px-2.5 py-2 text-right">OT.Hlpr</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                          {sewingRows.map((row) => (
                            <tr key={row.groupKey} className="hover:bg-sky-50/40">
                              <td className="px-3 py-2 font-sans font-bold text-slate-900 sticky left-0 bg-white border-r border-slate-200 whitespace-nowrap">
                                {row.groupKey}
                              </td>
                              <td className="px-2.5 py-2 text-right">{row.target.toLocaleString()}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                                {row.actualProd.toLocaleString()}
                              </td>
                              <td
                                className={`px-2.5 py-2 text-right font-bold ${
                                  row.devProd > 0 ? "text-rose-700" : "text-emerald-700"
                                }`}
                              >
                                {row.devProd.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2 text-right font-bold">{row.achvPct.toFixed(1)}%</td>
                              <td className="px-2.5 py-2 text-right">{row.targetEffPct.toFixed(1)}%</td>
                              <td
                                className={`px-2.5 py-2 text-right font-bold ${
                                  row.actualEffPct >= row.targetEffPct
                                    ? "text-emerald-700"
                                    : "text-amber-800"
                                }`}
                              >
                                {row.actualEffPct.toFixed(1)}%
                              </td>
                              <td className="px-2.5 py-2 text-right">{row.smvWeighted.toFixed(2)}</td>
                              <td className="px-2.5 py-2 text-right">{row.avgWorkHour.toFixed(1)}</td>
                              <td className="px-2.5 py-2 text-right">{row.usedOperator.toLocaleString()}</td>
                              <td className="px-2.5 py-2 text-right">{row.usedHelper.toLocaleString()}</td>
                              <td className="px-2.5 py-2 text-right">{row.numberOfLayout}</td>
                              <td className="px-2.5 py-2 text-right font-bold text-rose-800 bg-rose-50/50">
                                {row.nptMin.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2 text-right">{row.machineBreakdownMin}</td>
                              <td className="px-2.5 py-2 text-right">{row.inputNotAvailMin}</td>
                              <td className="px-2.5 py-2 text-right">{row.newStyleLayoutMin}</td>
                              <td className="px-2.5 py-2 text-right">
                                {row.cuttingDelayMin + row.fabricFaultMin + row.printDelayMin}
                              </td>
                              <td className="px-2.5 py-2 text-right">{row.refeedingMin}</td>
                              <td className="px-2.5 py-2 text-right">{row.otOperatorHrs}</td>
                              <td className="px-2.5 py-2 text-right">{row.otHelperHrs}</td>
                            </tr>
                          ))}
                          {data?.sewing?.totals && (
                            <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                              <td className="px-3 py-2.5 font-sans sticky left-0 bg-slate-100 border-r border-slate-200">
                                Total / Avg
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.target.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.actualProd.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.devProd.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.achvPct.toFixed(1)}%
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.targetEffPct.toFixed(1)}%
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.actualEffPct.toFixed(1)}%
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.smvWeighted.toFixed(2)}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.avgWorkHour.toFixed(1)}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.usedOperator.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.usedHelper.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.numberOfLayout}
                              </td>
                              <td className="px-2.5 py-2.5 text-right text-rose-800">
                                {data.sewing.totals.nptMin.toLocaleString()}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.machineBreakdownMin}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.inputNotAvailMin}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.newStyleLayoutMin}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">
                                {data.sewing.totals.cuttingDelayMin +
                                  data.sewing.totals.fabricFaultMin +
                                  data.sewing.totals.printDelayMin}
                              </td>
                              <td className="px-2.5 py-2.5 text-right">{data.sewing.totals.refeedingMin}</td>
                              <td className="px-2.5 py-2.5 text-right">{data.sewing.totals.otOperatorHrs}</td>
                              <td className="px-2.5 py-2.5 text-right">{data.sewing.totals.otHelperHrs}</td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* SECTION 2 & 3: HP SUMMARY & EOD QC SUMMARY (Screen 3 Bottom Tables) */}
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
                    {/* HP Summary */}
                    <div className="lg:col-span-7 bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-4 py-2 bg-emerald-700 text-white text-xs font-extrabold uppercase tracking-wider">
                        HP — Performance & Backlog Summary
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                              <th className="px-3 py-2 text-left">Group</th>
                              <th className="px-2 py-2 text-right">Target</th>
                              <th className="px-2 py-2 text-right">Actual.Ok</th>
                              <th className="px-2 py-2 text-right">Reject</th>
                              <th className="px-2 py-2 text-right">Rej.%</th>
                              <th className="px-2 py-2 text-right">Loss.Pcs</th>
                              <th className="px-2 py-2 text-right">Backlog</th>
                              <th className="px-2 py-2 text-right">Tar.Eff</th>
                              <th className="px-2 py-2 text-right">Act.Eff</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                            {sewingRows.map((r) => (
                              <tr key={r.groupKey} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-sans font-bold text-slate-900">
                                  {r.groupKey}
                                </td>
                                <td className="px-2 py-2 text-right">{r.target.toLocaleString()}</td>
                                <td className="px-2 py-2 text-right font-bold text-emerald-800">
                                  {r.actualOk.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right text-rose-700">{r.actualReject}</td>
                                <td className="px-2 py-2 text-right">{r.rejectPct.toFixed(2)}%</td>
                                <td className="px-2 py-2 text-right">{r.lossPcs.toLocaleString()}</td>
                                <td className="px-2 py-2 text-right">{r.backlogPcs.toLocaleString()}</td>
                                <td className="px-2 py-2 text-right">{r.targetEffPct.toFixed(1)}%</td>
                                <td className="px-2 py-2 text-right font-bold">{r.actualEffPct.toFixed(1)}%</td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>

                    {/* EOD QC Summary */}
                    <div className="lg:col-span-5 bg-white border border-slate-200 rounded-xl overflow-hidden">
                      <div className="px-4 py-2 bg-blue-700 text-white text-xs font-extrabold uppercase tracking-wider">
                        EOD — End-of-Day Quality Summary
                      </div>
                      <div className="overflow-x-auto">
                        <table className="w-full text-xs border-collapse">
                          <thead>
                            <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                              <th className="px-3 py-2 text-left">Group</th>
                              <th className="px-2 py-2 text-right">Ok.Gmt</th>
                              <th className="px-2 py-2 text-right">Rej</th>
                              <th className="px-2 py-2 text-right">Def</th>
                              <th className="px-2 py-2 text-right">Total.Gmt</th>
                              <th className="px-2 py-2 text-right">Rej.%</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                            {sewingRows.map((r) => (
                              <tr key={r.groupKey} className="hover:bg-slate-50">
                                <td className="px-3 py-2 font-sans font-bold text-slate-900">
                                  {r.groupKey}
                                </td>
                                <td className="px-2 py-2 text-right font-bold text-emerald-800">
                                  {r.actualOk.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right text-rose-700">{r.actualReject}</td>
                                <td className="px-2 py-2 text-right text-amber-800">{r.defectQty}</td>
                                <td className="px-2 py-2 text-right font-bold">
                                  {r.actualTotal.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right font-bold">{r.rejectPct.toFixed(2)}%</td>
                              </tr>
                            ))}
                            {data?.sewing?.totals && (
                              <tr className="bg-slate-100 border-t-2 border-slate-300 font-extrabold text-slate-900">
                                <td className="px-3 py-2 font-sans">Total</td>
                                <td className="px-2 py-2 text-right">
                                  {data.sewing.totals.actualOk.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right text-rose-700">
                                  {data.sewing.totals.actualReject.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right text-amber-800">
                                  {data.sewing.totals.defectQty.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {data.sewing.totals.actualTotal.toLocaleString()}
                                </td>
                                <td className="px-2 py-2 text-right">
                                  {data.sewing.totals.rejectPct.toFixed(2)}%
                                </td>
                              </tr>
                            )}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                </>
              )}
            </div>
          ) : (
            /* ================================================================
               ALL OTHER 11 REPORTS (Fabric, Dyeing, Cut, Print, Wash, Input, Poly, Subcon, Reverse, Carton, Ship)
               ================================================================ */
            <div className="space-y-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                {[
                  { label: "Required", value: ledgerSummary.req, tone: "text-slate-900" },
                  { label: "Issued / Sent", value: ledgerSummary.iss, tone: "text-blue-800" },
                  { label: "In-Transit / Wait", value: ledgerSummary.transit, tone: "text-amber-800" },
                  { label: "Received", value: ledgerSummary.recv, tone: "text-emerald-800" },
                  { label: "Reject / Rework", value: ledgerSummary.rej, tone: "text-rose-700" },
                  { label: "Open Balance", value: ledgerSummary.bal, tone: "text-indigo-900" },
                ].map((k) => (
                  <div
                    key={k.label}
                    className="bg-white border border-slate-200 rounded-xl px-3.5 py-2.5"
                  >
                    <div className="text-[10px] font-extrabold uppercase tracking-wider text-slate-500">
                      {k.label}
                    </div>
                    <div className={`text-lg font-extrabold font-mono tabular-nums mt-0.5 ${k.tone}`}>
                      {Math.round(k.value).toLocaleString()}
                    </div>
                  </div>
                ))}
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-2.5 bg-slate-900 text-white flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-extrabold uppercase tracking-wider">
                    {activeReportLabel}
                  </span>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setViewMode("rowzero")}
                      className="px-2.5 py-1 rounded-md bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Table2 className="w-3.5 h-3.5" /> Analyze in RowZero
                    </button>
                    <button
                      type="button"
                      onClick={exportLedgerCsv}
                      className="px-2.5 py-1 rounded-md bg-white text-slate-900 hover:bg-slate-100 text-xs font-bold flex items-center gap-1 cursor-pointer"
                    >
                      <Download className="w-3.5 h-3.5" /> Download CSV
                    </button>
                  </div>
                </div>

                <div className="overflow-x-auto">
                  <table className="w-full text-xs border-collapse">
                    <thead>
                      <tr className="bg-slate-100 border-b border-slate-200 text-[10px] font-extrabold uppercase text-slate-700">
                        <th className="px-3 py-2 text-left">Date</th>
                        <th className="px-3 py-2 text-left">Order Ref</th>
                        <th className="px-3 py-2 text-left">Buyer / Style</th>
                        <th className="px-3 py-2 text-left">Unit / Vendor Flow</th>
                        <th className="px-2.5 py-2 text-right">Req</th>
                        <th className="px-2.5 py-2 text-right">Issued</th>
                        <th className="px-2.5 py-2 text-right bg-amber-50 text-amber-900">In-Transit</th>
                        <th className="px-2.5 py-2 text-right text-emerald-900">Recv</th>
                        <th className="px-2.5 py-2 text-right text-rose-800">Rej/Rew</th>
                        <th className="px-2.5 py-2 text-right">Balance</th>
                        <th className="px-2.5 py-2 text-right">Aging</th>
                        <th className="px-3 py-2 text-left">Status</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200 font-mono tabular-nums">
                      {activeLedgerRows.length === 0 ? (
                        <tr>
                          <td colSpan={12} className="px-4 py-10 text-center font-sans text-slate-500">
                            No transactions recorded in this register for the selected filters yet.
                          </td>
                        </tr>
                      ) : (
                        activeLedgerRows.map((row) => (
                          <tr key={row.id} className="hover:bg-blue-50/40">
                            <td className="px-3 py-2 whitespace-nowrap">{row.date}</td>
                            <td className="px-3 py-2 font-bold text-slate-900 whitespace-nowrap">
                              {row.orderRef}
                            </td>
                            <td className="px-3 py-2 font-sans">
                              <div className="font-bold text-slate-900">{row.buyer}</div>
                              <div className="text-[11px] text-slate-600">{row.styleNo}</div>
                            </td>
                            <td className="px-3 py-2 font-sans text-slate-800">
                              <div>{row.unitOrVendor}</div>
                              {row.remarks && (
                                <div className="text-[10px] text-slate-500 truncate max-w-[220px]">
                                  {row.remarks}
                                </div>
                              )}
                            </td>
                            <td className="px-2.5 py-2 text-right">
                              {row.requiredQty.toLocaleString()} {row.uom}
                            </td>
                            <td className="px-2.5 py-2 text-right text-blue-800">
                              {row.issuedQty.toLocaleString()}
                            </td>
                            <td className="px-2.5 py-2 text-right font-bold text-amber-800 bg-amber-50/50">
                              {row.inTransitQty.toLocaleString()}
                            </td>
                            <td className="px-2.5 py-2 text-right font-bold text-emerald-800">
                              {row.receivedQty.toLocaleString()}
                            </td>
                            <td className="px-2.5 py-2 text-right text-rose-700">
                              {row.rejectReworkQty.toLocaleString()}
                            </td>
                            <td className="px-2.5 py-2 text-right font-bold text-slate-900">
                              {row.balanceQty.toLocaleString()}
                            </td>
                            <td className="px-2.5 py-2 text-right text-slate-700">{row.agingDays}d</td>
                            <td className="px-3 py-2 font-sans">
                              <span
                                className={`inline-block px-2 py-0.5 rounded border text-[10px] font-bold whitespace-nowrap ${statusBadge(
                                  row.status
                                )}`}
                              >
                                {row.status}
                              </span>
                            </td>
                          </tr>
                        ))
                      )}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>
          )}
        </main>
      </div>
      )}

      {/* ADD DAILY SEWING LINE OUTPUT MODAL */}
      {showAddModal && (
        <div
          className="fixed inset-0 z-50 bg-slate-950/60 flex items-center justify-center p-4"
          onClick={() => setShowAddModal(false)}
        >
          <form
            onSubmit={handleCreateSewingLog}
            onClick={(e) => e.stopPropagation()}
            className="bg-white border border-slate-200 rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl"
          >
            <div className="px-5 py-3.5 bg-slate-900 text-white flex items-center justify-between sticky top-0">
              <h2 className="text-sm font-extrabold">Log Daily Sewing Line Efficiency & NPT</h2>
              <button
                type="button"
                onClick={() => setShowAddModal(false)}
                className="p-1 rounded hover:bg-slate-800 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-4 text-xs">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {[
                  { label: "Date", key: "date", type: "date" },
                  { label: "Unit Name", key: "unitName", type: "text" },
                  { label: "Floor", key: "floorName", type: "text" },
                  { label: "Line No", key: "lineNo", type: "text" },
                  { label: "Buyer", key: "buyer", type: "text" },
                  { label: "Style / Order Ref", key: "styleNo", type: "text" },
                ].map((f) => (
                  <label key={f.key} className="block space-y-1">
                    <span className="font-bold text-slate-700">{f.label}</span>
                    <input
                      type={f.type}
                      value={(draft as any)[f.key]}
                      onChange={(e) => setDraft({ ...draft, [f.key]: e.target.value })}
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900"
                      required={f.key !== "styleNo"}
                    />
                  </label>
                ))}
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 pt-2 border-t border-slate-200">
                {[
                  { label: "Target (Pcs)", key: "target" },
                  { label: "Actual Ok (Pcs)", key: "actualOk" },
                  { label: "Reject (Pcs)", key: "actualReject" },
                  { label: "Defect (Pcs)", key: "defectQty" },
                  { label: "SMV", key: "smv", step: "0.01" },
                  { label: "Work Hours", key: "workHours", step: "0.5" },
                  { label: "Operators", key: "operators" },
                  { label: "Helpers", key: "helpers" },
                  { label: "Target Eff %", key: "targetEffPct", step: "0.5" },
                  { label: "M/C Breakdown (m)", key: "machineBreakdownMin" },
                  { label: "Input Not Avail (m)", key: "inputNotAvailMin" },
                  { label: "New Style Layout (m)", key: "newStyleLayoutMin" },
                  { label: "Cutting Delay (m)", key: "cuttingDelayMin" },
                  { label: "Fabric Fault (m)", key: "fabricFaultMin" },
                  { label: "OT Operator Hrs", key: "otOperatorHrs", step: "0.5" },
                  { label: "OT Helper Hrs", key: "otHelperHrs", step: "0.5" },
                ].map((f) => (
                  <label key={f.key} className="block space-y-1">
                    <span className="font-bold text-slate-700">{f.label}</span>
                    <input
                      type="number"
                      step={f.step || "1"}
                      min={0}
                      value={(draft as any)[f.key]}
                      onChange={(e) =>
                        setDraft({ ...draft, [f.key]: Number(e.target.value || 0) })
                      }
                      className="w-full px-2.5 py-1.5 rounded-lg border border-slate-300 text-slate-900 font-mono"
                    />
                  </label>
                ))}
              </div>

              <div className="flex justify-end gap-2 pt-3 border-t border-slate-200">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="px-4 py-2 rounded-lg border border-slate-300 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-700 text-white font-bold flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                >
                  {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                  Save Line Efficiency Log
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
}
