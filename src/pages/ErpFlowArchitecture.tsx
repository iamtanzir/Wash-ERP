/**
 * ERP Flow Architecture — Super Admin view
 * Renders Mermaid Flow Chart + Conditional Sequence Diagram,
 * Routing Table, Conditional Flow logic (code + DB schema).
 */
import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import {
  ArrowLeft,
  Code2,
  Copy,
  Database,
  Download,
  FileText,
  GitBranch,
  Loader2,
  RefreshCw,
  ShieldCheck,
  Table2,
  Workflow,
} from "lucide-react";
import { toast } from "sonner";
import { useAuth } from "../contexts/AuthContext";
import type {
  DiagramBlueprint,
  DiagramPresetId,
  DynamicRouteCase,
  DynamicRoutingState,
} from "../erp-root/routingTypes";

function getAuthHeaders(): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    "Content-Type": "application/json",
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

function generateMermaidFromBlueprint(bp: DiagramBlueprint): string {
  const lines: string[] = ["flowchart TD"];
  for (const n of bp.nodes) {
    const safeLabel = n.label.replace(/"/g, "'");
    if (n.shape === "diamond") {
      lines.push(`    ${n.id}{"${safeLabel}"}`);
    } else {
      lines.push(`    ${n.id}["${safeLabel}"]`);
    }
  }
  lines.push("");
  for (const e of bp.edges) {
    const arrow = e.style === "dashed" ? "-.->" : "-->";
    if (e.label) {
      lines.push(`    ${e.source} ${arrow}|"${e.label.replace(/"/g, "'")}"| ${e.target}`);
    } else {
      lines.push(`    ${e.source} ${arrow} ${e.target}`);
    }
  }
  return lines.join("\n");
}

function generateConditionalSequenceDiagram(cases: DynamicRouteCase[]): string {
  const lines: string[] = ["sequenceDiagram"];
  lines.push("  participant Buyer as Buyer / Merch");
  lines.push("  participant DRE as Dynamic Routing Engine");
  lines.push("  participant Textile as Textile (T1-T5)");
  lines.push("  participant Garments as Garments (G1-G4)");
  lines.push("  participant Print as Print & Emb (P1-P4)");
  lines.push("  participant Wash as Wash Unit (W1-W4)");
  lines.push("  participant Finish as Finishing & Packing (U5)");
  lines.push("  participant Export as Logistics & Export (U6)");
  lines.push("");
  lines.push("  Buyer->>DRE: PO Intake (print_type, emb_type, wash_type, sequence_mode)");
  lines.push("  DRE->>Textile: Fabric Req / Issue");
  lines.push("  Textile->>Garments: Fabric Issue (T5 -> G1)");
  lines.push("  Garments->>Garments: Cut (Step 10) -> Sew (Step 20)");
  lines.push("");
  lines.push("  alt Pre-Wash sequence (Cases 1-8)");
  lines.push("    opt Print / Emb present");
  lines.push("      Garments->>Print: Print / Emb (Step 30)");
  lines.push("      Print->>Wash: Printed Body handover");
  lines.push("    end");
  lines.push("    opt Wash present");
  lines.push("      Wash->>Wash: Wash Batch + QC (Step 40)");
  lines.push("    end");
  lines.push("    Wash-->>Garments: skip if wash_type=none");
  lines.push("  else Post-Wash sequence (Cases 9-13)");
  lines.push("    opt Wash present");
  lines.push("      Garments->>Wash: Wash first (Step 30)");
  lines.push("    end");
  lines.push("    opt Print / Emb present");
  lines.push("      Wash->>Print: After-Wash Print / Emb (Step 40)");
  lines.push("    end");
  lines.push("  end");
  lines.push("");
  lines.push("  Garments->>Finish: Finish & Packing (Step 50)");
  lines.push("  Finish->>Export: Finished Goods (U5 -> U6)");
  lines.push("  Export-->>Buyer: Shipment Docs (LC / BL)");
  lines.push("");
  lines.push("  Note over DRE: Skip rules auto-evaluate (print_type=none, emb_type=none, wash_type=none)");
  lines.push(`  Note over DRE: ${cases.length} conditional route cases registered`);
  return lines.join("\n");
}

function generateAllCasesSql(cases: DynamicRouteCase[]): string {
  const header = [
    "-- ERP SYSTEM Dynamic Routing Engine (route_steps schema & conditional rules)",
    "CREATE TABLE IF NOT EXISTS route_steps (",
    "  case_number INT NOT NULL,",
    "  route_name VARCHAR(120) NOT NULL,",
    "  sequence_mode VARCHAR(20) NOT NULL,",
    "  step_order INT NOT NULL,",
    "  stage_key VARCHAR(24) NOT NULL,",
    "  stage_label VARCHAR(48) NOT NULL,",
    "  skipped BOOLEAN DEFAULT FALSE,",
    "  job_work_mode VARCHAR(20) DEFAULT 'inhouse'",
    ");",
    "",
  ];
  const rows: string[] = [];
  for (const c of cases) {
    for (const step of c.steps) {
      rows.push(
        `INSERT INTO route_steps VALUES (${c.caseNumber}, '${c.routeName.replace(/'/g, "''")}', '${c.sequenceMode}', ${step.stepOrder}, '${step.stageKey}', '${step.label.replace(/'/g, "''")}', ${step.skipped ? "TRUE" : "FALSE"}, '${c.jobWorkMode}');`
      );
    }
  }
  return [...header, ...rows].join("\n");
}

const CONDITIONAL_LOGIC_CODE = `// Conditional Flow resolution logic (src/server/dynamicRoutingEngine.ts)
export function buildStepsForAttributes(params) {
  const hasPrint = params.printType !== "none";
  const hasEmb   = params.embType   !== "none";
  const hasWash  = params.washType  !== "none";

  // Print / Emb stage (Step 30 pre-wash / Step 40 post-wash)
  //   hasPrint && hasEmb  -> PRINT_EMB (Print+Emb)   [U3,P2,P3,P4]
  //   hasPrint only        -> PRINT                 [U3,P2,P4]
  //   hasEmb only          -> EMB                  [U3,P3,P4]
  //   none                -> skipped (print_type=none & emb_type=none)
  //
  // Wash stage (Step 40 pre-wash / Step 30 post-wash)
  //   hasWash             -> WASH                  [U4,W1,W2,W4]
  //   none                -> skipped (wash_type=none)
  //
  // Middle order depends on sequenceMode:
  //   pre_wash  -> [Print/Emb, Wash]
  //   post_wash -> [Wash, Print/Emb]
  //
  // Fixed steps: CUT(10) -> SEW(20) -> ... -> FINISH(50)
  // Job work: inhouse -> JW_IN, outsource -> JW_OUT
}`;

// ---------- Mermaid renderer ----------
let mermaidPromise: Promise<any> | null = null;
function loadMermaidGlobal(): Promise<any> {
  if (mermaidPromise) return mermaidPromise;
  mermaidPromise = new Promise((resolve, reject) => {
    if ((window as any).mermaid) {
      const m = (window as any).mermaid;
      try {
        m.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
      } catch {}
      resolve(m);
      return;
    }
    const script = document.createElement("script");
    script.src = "https://cdn.jsdelivr.net/npm/mermaid@10/dist/mermaid.min.js";
    script.onload = () => {
      const m = (window as any).mermaid;
      try {
        m.initialize({ startOnLoad: false, theme: "default", securityLevel: "strict" });
      } catch {}
      resolve(m);
    };
    script.onerror = () => reject(new Error("Failed to load Mermaid from CDN"));
    document.head.appendChild(script);
  });
  return mermaidPromise;
}

function useMermaidRender(code: string) {
  const [svg, setSvg] = useState<string>("");
  const [err, setErr] = useState<string>("");
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;
    async function run() {
      setLoading(true);
      setErr("");
      try {
        const mermaid = await loadMermaidGlobal();
        const id = "mmd-" + Math.random().toString(36).slice(2);
        const { svg: rendered } = await mermaid.render(id, code);
        const safeSvg = String(rendered || "")
          .replace(/<script[\s\S]*?<\/script>/gi, "")
          .replace(/\son[a-z]+\s*=\s*["'][^"']*["']/gi, "");
        if (!cancelled) {
          setSvg(safeSvg);
          setLoading(false);
        }
      } catch (e: any) {
        if (!cancelled) {
          setErr(e?.message || String(e));
          setLoading(false);
        }
      }
    }
    run();
    return () => {
      cancelled = true;
    };
  }, [code]);

  return { svg, err, loading };
}

function MermaidBlock({ title, code }: { title: string; code: string }) {
  const { svg, err, loading } = useMermaidRender(code);
  const [copied, setCopied] = useState(false);

  const copy = async () => {
    await navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
    toast.success("Copied Mermaid code");
  };

  const download = () => {
    const blob = new Blob([code], { type: "text/plain;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${title.replace(/\s+/g, "-").toLowerCase()}.mmd`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
      <div className="flex items-center justify-between px-4 py-3 border-b border-slate-100 bg-slate-50">
        <h3 className="text-sm font-bold text-slate-900">{title}</h3>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Copy size={13} /> {copied ? "Copied" : "Copy Code"}
          </button>
          <button
            type="button"
            onClick={download}
            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-100"
          >
            <Download size={13} /> .mmd
          </button>
        </div>
      </div>
      <div className="p-4 overflow-auto bg-white">
        {loading && (
          <div className="flex items-center justify-center py-10 text-slate-500">
            <Loader2 className="w-5 h-5 animate-spin mr-2" /> Rendering diagram...
          </div>
        )}
        {err && (
          <div className="text-xs text-rose-600 bg-rose-50 border border-rose-200 rounded-lg p-3">
            Render error: {err}
          </div>
        )}
        {!loading && !err && (
          <div
            className="flex justify-center"
            dangerouslySetInnerHTML={{ __html: svg }}
          />
        )}
      </div>
      <details className="border-t border-slate-100">
        <summary className="px-4 py-2 text-xs font-semibold text-slate-500 cursor-pointer hover:text-slate-700">
          View Mermaid code
        </summary>
        <pre className="px-4 pb-4 text-[11px] font-mono text-slate-700 overflow-auto max-h-60 whitespace-pre">
          {code}
        </pre>
      </details>
    </div>
  );
}

export default function ErpFlowArchitecture() {
  const navigate = useNavigate();
  const { isSuperAdmin } = useAuth();
  const [loading, setLoading] = useState(true);
  const [diagrams, setDiagrams] = useState<Record<DiagramPresetId, DiagramBlueprint> | null>(null);
  const [routeCases, setRouteCases] = useState<DynamicRouteCase[]>([]);
  const [activePreset, setActivePreset] = useState<DiagramPresetId>("master-erp");
  const [tab, setTab] = useState<"diagrams" | "sequence" | "routing" | "logic">("diagrams");

  const loadState = useCallback(async () => {
    if (!isSuperAdmin) {
      setLoading(false);
      return;
    }
    setLoading(true);
    try {
      const res = await fetch("/api/routing-engine/state", {
        credentials: "include",
        headers: getAuthHeaders(),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "Failed to load routing state");
      }
      const data: DynamicRoutingState = await res.json();
      setDiagrams(data.diagrams);
      setRouteCases(data.routeCases || []);
    } catch (e: any) {
      toast.error(e.message || "Unable to load");
    } finally {
      setLoading(false);
    }
  }, [isSuperAdmin]);

  useEffect(() => {
    loadState();
  }, [loadState]);

  const flowchartCode = useMemo(() => {
    if (!diagrams) return "";
    return generateMermaidFromBlueprint(diagrams[activePreset]);
  }, [diagrams, activePreset]);

  const sequenceCode = useMemo(() => generateConditionalSequenceDiagram(routeCases), [routeCases]);
  const sqlCode = useMemo(() => generateAllCasesSql(routeCases), [routeCases]);

  if (!isSuperAdmin) {
    return (
      <div className="flex items-center justify-center h-[60vh] text-slate-500">
        Super Admin access required.
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-3">
        <div>
          <h1 className="text-xl font-bold text-slate-900">ERP Flow Architecture — Super Admin</h1>
          <p className="text-xs text-slate-500 mt-0.5">
            Mermaid Flow Chart, Conditional Sequence Diagram, Routing Table &amp; Conditional Flow logic (code + DB).
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => navigate("/dynamic-routing")}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold"
          >
            <Workflow size={14} className="text-sky-400" /> Open DrawDB Studio
          </button>
          <button
            type="button"
            onClick={loadState}
            className="inline-flex items-center gap-2 px-3.5 py-2 rounded-lg bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
          >
            <RefreshCw size={14} /> Refresh
          </button>
        </div>
      </div>

      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { key: "diagrams", label: "Flow Chart (Mermaid)", icon: GitBranch },
          { key: "sequence", label: "Conditional Sequence Diagram", icon: Workflow },
          { key: "routing", label: "Routing Table", icon: Table2 },
          { key: "logic", label: "Conditional Flow Logic & DB", icon: Code2 },
        ].map((t) => {
          const Icon = t.icon;
          const active = tab === t.key;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => setTab(t.key as any)}
              className={`inline-flex items-center gap-2 px-3.5 py-2 rounded-lg text-xs font-semibold transition-colors ${
                active
                  ? "bg-blue-600 text-white"
                  : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
              }`}
            >
              <Icon size={14} /> {t.label}
            </button>
          );
        })}
      </div>

      {loading && (
        <div className="flex items-center justify-center py-16 text-slate-500">
          <Loader2 className="w-6 h-6 animate-spin mr-2" /> Loading...
        </div>
      )}

      {!loading && (
        <>
          {tab === "diagrams" && diagrams && (
            <div className="space-y-4">
              <div className="flex flex-wrap gap-2">
                {(["master-erp", "universal-process", "routing-sequence"] as DiagramPresetId[]).map((p) => (
                  <button
                    key={p}
                    type="button"
                    onClick={() => setActivePreset(p)}
                    className={`px-3 py-1.5 rounded-md text-xs font-semibold ${
                      activePreset === p
                        ? "bg-slate-900 text-white"
                        : "bg-white border border-slate-200 text-slate-700 hover:bg-slate-50"
                    }`}
                  >
                    {diagrams[p].name}
                  </button>
                ))}
              </div>
              <MermaidBlock title={diagrams[activePreset].name} code={flowchartCode} />
            </div>
          )}

          {tab === "sequence" && (
            <MermaidBlock title="Updated Flow — Conditional Sequence Diagram" code={sequenceCode} />
          )}

          {tab === "routing" && (
            <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-100 bg-slate-50">
                <h3 className="text-sm font-bold text-slate-900">Routing Table — Conditional Route Cases</h3>
                <p className="text-xs text-slate-500 mt-0.5">{routeCases.length} cases registered</p>
              </div>
              <div className="overflow-auto">
                <table className="w-full text-xs">
                  <thead className="bg-slate-100 text-slate-700">
                    <tr>
                      <th className="px-3 py-2 text-left font-bold">#</th>
                      <th className="px-3 py-2 text-left font-bold">Route Name</th>
                      <th className="px-3 py-2 text-left font-bold">Sequence</th>
                      <th className="px-3 py-2 text-left font-bold">Print</th>
                      <th className="px-3 py-2 text-left font-bold">Emb</th>
                      <th className="px-3 py-2 text-left font-bold">Wash</th>
                      <th className="px-3 py-2 text-left font-bold">Job Work</th>
                      <th className="px-3 py-2 text-left font-bold">Active Steps</th>
                      <th className="px-3 py-2 text-left font-bold">Skipped</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {routeCases.map((c) => (
                      <tr key={c.id} className="hover:bg-slate-50">
                        <td className="px-3 py-2 font-mono font-bold">{c.caseNumber}</td>
                        <td className="px-3 py-2 font-semibold">{c.routeName}</td>
                        <td className="px-3 py-2">{c.sequenceMode}</td>
                        <td className="px-3 py-2">{c.printType}</td>
                        <td className="px-3 py-2">{c.embType}</td>
                        <td className="px-3 py-2">{c.washType}</td>
                        <td className="px-3 py-2">{c.jobWorkMode}</td>
                        <td className="px-3 py-2 font-mono">
                          {c.steps.filter((s) => !s.skipped).map((s) => s.stepOrder).join(" → ")}
                        </td>
                        <td className="px-3 py-2 text-slate-500">
                          {c.steps
                            .filter((s) => s.skipped)
                            .map((s) => `${s.stageKey}(${s.skipReason})`)
                            .join(", ") || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {tab === "logic" && (
            <div className="space-y-4">
              <div className="bg-slate-900 text-slate-100 rounded-xl p-5 border border-slate-800">
                <div className="flex items-center gap-2 mb-3">
                  <Code2 size={16} className="text-sky-400" />
                  <h3 className="text-sm font-bold text-white">Conditional Flow Handling — Code</h3>
                </div>
                <pre className="text-[11px] font-mono text-slate-200 overflow-auto max-h-96 whitespace-pre">
                  {CONDITIONAL_LOGIC_CODE}
                </pre>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                <div className="px-4 py-3 border-b border-slate-100 bg-slate-50 flex items-center gap-2">
                  <Database size={14} className="text-slate-600" />
                  <h3 className="text-sm font-bold text-slate-900">Database Schema &amp; Seed (route_steps)</h3>
                </div>
                <pre className="px-4 py-4 text-[11px] font-mono text-slate-700 overflow-auto max-h-96 whitespace-pre">
                  {sqlCode}
                </pre>
                <div className="px-4 py-3 border-t border-slate-100 flex gap-2">
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(sqlCode);
                      toast.success("Copied SQL");
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Copy size={13} /> Copy SQL
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      const blob = new Blob([sqlCode], { type: "text/plain;charset=utf-8" });
                      const url = URL.createObjectURL(blob);
                      const a = document.createElement("a");
                      a.href = url;
                      a.download = "erp-routing-route-steps.sql";
                      document.body.appendChild(a);
                      a.click();
                      document.body.removeChild(a);
                      URL.revokeObjectURL(url);
                    }}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-md bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                  >
                    <Download size={13} /> .sql
                  </button>
                </div>
              </div>

              <div className="bg-white border border-slate-200 rounded-xl p-4">
                <div className="flex items-center gap-2 mb-2">
                  <FileText size={14} className="text-slate-600" />
                  <h3 className="text-sm font-bold text-slate-900">Skip Rules Reference</h3>
                </div>
                <ul className="text-xs text-slate-700 space-y-1.5 list-disc pl-5">
                  <li><code className="font-mono bg-slate-100 px-1 rounded">print_type = none AND emb_type = none</code> → Print/Emb stage skipped (step marked skipped, skipReason recorded).</li>
                  <li><code className="font-mono bg-slate-100 px-1 rounded">wash_type = none</code> → Wash stage skipped.</li>
                  <li><code className="font-mono bg-slate-100 px-1 rounded">sequenceMode = pre_wash</code> → Print/Emb (30) then Wash (40).</li>
                  <li><code className="font-mono bg-slate-100 px-1 rounded">sequenceMode = post_wash</code> → Wash (30) then Print/Emb (40).</li>
                  <li><code className="font-mono bg-slate-100 px-1 rounded">jobWorkMode = outsource</code> → highlights Outsource/Sub-Factory path (JW_OUT).</li>
                  <li>Fixed steps always active: CUT(10) → SEW(20) → FINISH(50); Job work mode recorded in route_steps.job_work_mode.</li>
                </ul>
              </div>
            </div>
          )}
        </>
      )}
    </div>
  );
}