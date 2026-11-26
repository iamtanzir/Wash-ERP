import React, { useEffect, useState } from "react";
import {
  Search,
  ExternalLink,
  Download,
  RefreshCw,
  ArrowUpRight,
  Globe,
  Code2,
  Database,
  Star,
} from "lucide-react";
import { toast } from "sonner";
import { api } from "../lib/api";
import { cn } from "../lib/utils";

interface SourceForgeProject {
  shortname: string;
  name: string;
  url: string;
  filesUrl: string;
  homepage: string | null;
  summary: string;
  createdAt: string | null;
  categories: string[];
  downloads30d: number | null;
  dbSupport: string;
  bridgeTab?: "onfinity" | "dolibarr" | "freesql" | "apex";
}

interface ApexOssRepo {
  id: number;
  fullName: string;
  name: string;
  url: string;
  description: string;
  stars: number;
  forks: number;
  language: string;
  license: string;
  updatedAt: string;
  topics: string[];
}

interface Props {
  onSwitchTab: (tab: "apex" | "freesql" | "hands-on" | "odoo" | "erpnext" | "dolibarr" | "onfinity" | "docker") => void;
}

const SOURCEFORGE_WINDOWS_QUERY_URL = "https://sourceforge.net/directory/windows/?q=oracle%20apex%20erp";

const APEX_QUICK_QUERIES = [
  "oracle apex erp",
  "oracle apex garments",
  "oracle apex inventory",
  "oracle apex hrms",
  "oracle apex accounting",
];

export default function SourceForgeApexDirectory({ onSwitchTab }: Props) {
  const [mode, setMode] = useState<"sourceforge" | "apex-oss">("sourceforge");

  // SourceForge live REST catalog + custom slug inspector
  const [sfProjects, setSfProjects] = useState<SourceForgeProject[]>([]);
  const [loadingSf, setLoadingSf] = useState(false);
  const [inspectInput, setInspectInput] = useState("");
  const [inspecting, setInspecting] = useState(false);
  const [inspectedProject, setInspectedProject] = useState<SourceForgeProject | null>(null);

  // Open-source Oracle APEX GitHub search
  const [apexQuery, setApexQuery] = useState("oracle apex erp");
  const [apexRepos, setApexRepos] = useState<ApexOssRepo[]>([]);
  const [apexTotal, setApexTotal] = useState(0);
  const [loadingApexOss, setLoadingApexOss] = useState(false);

  const loadSourceForgeCatalog = async () => {
    setLoadingSf(true);
    try {
      const res = await api.getSourceForgeErpCatalog();
      setSfProjects(Array.isArray(res?.projects) ? res.projects : []);
    } catch (err: any) {
      toast.error(err?.message || "Failed to load SourceForge ERP catalog");
    } finally {
      setLoadingSf(false);
    }
  };

  const runApexOssSearch = async (queryOverride?: string) => {
    const q = (queryOverride ?? apexQuery).trim() || "oracle apex erp";
    if (queryOverride) setApexQuery(queryOverride);
    setLoadingApexOss(true);
    try {
      const res = await api.searchOpenSourceApexErp(q);
      setApexRepos(Array.isArray(res?.items) ? res.items : []);
      setApexTotal(Number(res?.totalCount) || 0);
    } catch (err: any) {
      toast.error(err?.message || "Failed to search open-source Oracle APEX ERP projects");
    } finally {
      setLoadingApexOss(false);
    }
  };

  useEffect(() => {
    loadSourceForgeCatalog();
  }, []);

  useEffect(() => {
    if (mode === "apex-oss" && apexRepos.length === 0 && !loadingApexOss) {
      runApexOssSearch("oracle apex erp");
    }
  }, [mode]);

  const handleInspectSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inspectInput.trim()) return toast.error("Enter a SourceForge project slug or URL (e.g. idempiere).");
    setInspecting(true);
    try {
      const res = await api.inspectSourceForgeProject(inspectInput.trim());
      if (res?.project) {
        setInspectedProject(res.project);
        toast.success(`Loaded live SourceForge data for ${res.project.name}`);
      }
    } catch (err: any) {
      toast.error(err?.message || "SourceForge project lookup failed");
    } finally {
      setInspecting(false);
    }
  };

  return (
    <div className="bg-white border border-slate-200 rounded-xl p-6 space-y-5">
      {/* Header */}
      <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-base font-bold text-slate-900">
            SourceForge &amp; Open-Source Oracle APEX ERP Directory (Windows &amp; Web)
          </h2>
          <p className="text-xs text-slate-600 mt-0.5">
            Live SourceForge REST catalog for Oracle-compatible Windows ERPs + real-time open-source Oracle APEX ERP repository finder.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          <a
            href={SOURCEFORGE_WINDOWS_QUERY_URL}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 bg-slate-900 hover:bg-slate-800 text-white text-xs font-semibold px-3.5 py-2 rounded-lg transition-colors"
          >
            <Globe size={13} />
            <span>Open 103 SourceForge Results</span>
            <ExternalLink size={12} />
          </a>
          <div className="bg-slate-100 p-1 rounded-lg inline-flex gap-1">
            <button
              type="button"
              onClick={() => setMode("sourceforge")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                mode === "sourceforge" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              SourceForge ERP Catalog
            </button>
            <button
              type="button"
              onClick={() => setMode("apex-oss")}
              className={cn(
                "px-3 py-1.5 rounded-md text-xs font-semibold transition-colors cursor-pointer",
                mode === "apex-oss" ? "bg-white text-slate-900 shadow-xs" : "text-slate-600 hover:text-slate-900"
              )}
            >
              Oracle APEX Open-Source Apps
            </button>
          </div>
        </div>
      </div>

      {/* MODE 1: SOURCEFORGE LIVE REST CATALOG & INSPECTOR */}
      {mode === "sourceforge" && (
        <div className="space-y-4">
          {/* Inspect any SourceForge slug or URL from the 103 results */}
          <form onSubmit={handleInspectSubmit} className="bg-slate-50 border border-slate-200 rounded-lg p-3.5 flex flex-col sm:flex-row gap-2.5 items-stretch sm:items-center">
            <div className="flex-1 flex items-center gap-2 bg-white border border-slate-300 rounded-lg px-3 py-1.5">
              <Search size={14} className="text-slate-500 shrink-0" />
              <input
                type="text"
                value={inspectInput}
                onChange={(e) => setInspectInput(e.target.value)}
                placeholder="Paste any SourceForge project slug or URL (e.g. idempiere, adempiere, openbravo, https://sourceforge.net/projects/...)"
                className="w-full text-xs font-mono text-slate-900 bg-transparent focus:outline-none"
              />
            </div>
            <button
              type="submit"
              disabled={inspecting}
              className="inline-flex items-center justify-center gap-1.5 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer shrink-0"
            >
              <RefreshCw size={12} className={inspecting ? "animate-spin" : ""} />
              <span>{inspecting ? "Inspecting..." : "Inspect Live Project"}</span>
            </button>
          </form>

          {inspectedProject && (
            <div className="bg-blue-50/70 border border-blue-200 rounded-lg p-4 space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-slate-900">{inspectedProject.name}</span>
                  <span className="ml-2 text-[11px] font-mono text-blue-800">/{inspectedProject.shortname}</span>
                </div>
                <div className="flex items-center gap-2">
                  {typeof inspectedProject.downloads30d === "number" && (
                    <span className="text-[11px] font-mono font-semibold text-slate-700">
                      {inspectedProject.downloads30d.toLocaleString()} downloads (30d)
                    </span>
                  )}
                  <a
                    href={inspectedProject.filesUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold px-2.5 py-1 rounded-md"
                  >
                    <Download size={11} />
                    <span>Windows / Files</span>
                  </a>
                  <a
                    href={inspectedProject.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1 bg-white border border-slate-300 hover:bg-slate-50 text-slate-800 text-[11px] font-semibold px-2.5 py-1 rounded-md"
                  >
                    <span>SourceForge</span>
                    <ExternalLink size={11} />
                  </a>
                </div>
              </div>
              <p className="text-xs text-slate-700 leading-relaxed">{inspectedProject.summary}</p>
            </div>
          )}

          {/* Live-hydrated SourceForge ERP Directory Cards */}
          {loadingSf ? (
            <div className="py-10 text-center text-xs text-slate-500 font-medium">
              Fetching live project metadata &amp; 30-day download stats from SourceForge REST API...
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {sfProjects.map((proj) => (
                <div
                  key={proj.shortname}
                  className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-2">
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <h3 className="text-sm font-bold text-slate-900">{proj.name}</h3>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5 flex items-center gap-1.5">
                          <Database size={11} className="text-slate-400 shrink-0" />
                          <span>{proj.dbSupport}</span>
                        </div>
                      </div>
                      {typeof proj.downloads30d === "number" && (
                        <span className="text-[11px] font-mono font-semibold text-emerald-700 bg-emerald-50 border border-emerald-200 px-2 py-0.5 rounded-md shrink-0 tabular-nums">
                          {proj.downloads30d.toLocaleString()}/30d
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{proj.summary}</p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
                    <a
                      href={proj.filesUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-slate-900 hover:bg-slate-800 text-white text-[11px] font-semibold px-2.5 py-1.5 rounded-md"
                    >
                      <Download size={11} />
                      <span>Download</span>
                    </a>
                    <a
                      href={proj.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 bg-slate-100 hover:bg-slate-200 text-slate-800 text-[11px] font-semibold px-2.5 py-1.5 rounded-md"
                    >
                      <span>Project Page</span>
                      <ExternalLink size={11} />
                    </a>
                    {proj.bridgeTab && (
                      <button
                        type="button"
                        onClick={() => onSwitchTab(proj.bridgeTab!)}
                        className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-blue-700 hover:text-blue-900 cursor-pointer"
                      >
                        <span>Open Connector</span>
                        <ArrowUpRight size={12} />
                      </button>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* MODE 2: LIVE OPEN-SOURCE ORACLE APEX ERP REPOSITORIES */}
      {mode === "apex-oss" && (
        <div className="space-y-4">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                runApexOssSearch();
              }}
              className="flex-1 flex gap-2"
            >
              <div className="flex-1 flex items-center gap-2 bg-slate-50 border border-slate-300 rounded-lg px-3 py-1.5">
                <Search size={14} className="text-slate-500 shrink-0" />
                <input
                  type="text"
                  value={apexQuery}
                  onChange={(e) => setApexQuery(e.target.value)}
                  placeholder="Search open-source Oracle APEX ERP apps..."
                  className="w-full text-xs text-slate-900 bg-transparent focus:outline-none"
                />
              </div>
              <button
                type="submit"
                disabled={loadingApexOss}
                className="bg-blue-600 hover:bg-blue-700 disabled:bg-blue-300 text-white text-xs font-semibold px-4 py-2 rounded-lg cursor-pointer shrink-0"
              >
                {loadingApexOss ? "Searching..." : "Search"}
              </button>
            </form>
          </div>

          <div className="flex flex-wrap items-center gap-1.5">
            {APEX_QUICK_QUERIES.map((q) => (
              <button
                key={q}
                type="button"
                onClick={() => runApexOssSearch(q)}
                className={cn(
                  "px-2.5 py-1 rounded-md text-[11px] font-semibold border transition-colors cursor-pointer",
                  apexQuery.toLowerCase() === q
                    ? "bg-slate-900 text-white border-slate-900"
                    : "bg-slate-50 text-slate-700 border-slate-200 hover:bg-slate-100"
                )}
              >
                {q}
              </button>
            ))}
            {apexTotal > 0 && (
              <span className="ml-auto text-[11px] font-mono text-slate-500">
                {apexTotal.toLocaleString()} matching open-source repos
              </span>
            )}
          </div>

          {loadingApexOss ? (
            <div className="py-10 text-center text-xs text-slate-500 font-medium">
              Searching live open-source Oracle APEX ERP repositories...
            </div>
          ) : apexRepos.length === 0 ? (
            <div className="py-8 text-center text-xs text-slate-500 border border-dashed border-slate-200 rounded-lg">
              No repositories found for this query. Try another search term above.
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {apexRepos.map((repo) => (
                <div
                  key={repo.id}
                  className="border border-slate-200 rounded-xl p-4 bg-white flex flex-col justify-between gap-3 hover:border-slate-300 transition-colors"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className="text-xs font-bold text-slate-900 font-mono break-all">{repo.fullName}</h3>
                      <span className="inline-flex items-center gap-1 text-[11px] font-mono font-semibold text-amber-700 shrink-0">
                        <Star size={11} className="fill-amber-400 text-amber-500" />
                        {repo.stars}
                      </span>
                    </div>
                    <p className="text-xs text-slate-600 leading-relaxed line-clamp-3">{repo.description}</p>
                  </div>

                  <div className="flex items-center justify-between gap-2 pt-2 border-t border-slate-100 text-[11px]">
                    <span className="inline-flex items-center gap-1 font-mono text-slate-600">
                      <Code2 size={11} />
                      <span>{repo.language}</span>
                    </span>
                    <a
                      href={repo.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-blue-700 hover:text-blue-900 font-semibold"
                    >
                      <span>Open Repo</span>
                      <ExternalLink size={11} />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
