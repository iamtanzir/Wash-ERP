import React, { useCallback, useEffect, useState } from "react";
import {
  Cloud,
  HardDrive,
  ShieldCheck,
  RefreshCw,
  Download,
  RotateCcw,
  Trash2,
  CheckCircle2,
  Lock,
  Copy,
  Building2,
  Plus,
  Terminal,
  ExternalLink,
  AlertCircle,
  Database,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";
import {
  fetchSiaVaultOverview,
  registerSiaCompanyVault,
  deleteSiaCompanyVault,
  restoreCompanySiaSnapshot,
  deleteCompanySiaSnapshot,
  downloadCompanySiaSnapshot,
  triggerBackupToSia,
  testSiaBucketConnection,
  fetchSiaS3BucketObjects,
  type SiaCompanyVaultClient,
  type SiaSetupTemplates,
  type SiaSnapshotClient,
  type SiaStatusResponse,
  type SiaS3ObjectItem,
  type SiaConnectionTestResult,
} from "../lib/siaStorage";

function formatBytes(bytes: number): string {
  if (!bytes || bytes <= 0) return "0 B";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

export default function SiaBackupManager() {
  const [loading, setLoading] = useState(true);
  const [status, setStatus] = useState<SiaStatusResponse | null>(null);
  const [companies, setCompanies] = useState<SiaCompanyVaultClient[]>([]);
  const [snapshots, setSnapshots] = useState<SiaSnapshotClient[]>([]);
  const [templates, setTemplates] = useState<SiaSetupTemplates | null>(null);

  const [selectedSlug, setSelectedSlug] = useState<string>("primary-erp-company");
  const [snapshotNote, setSnapshotNote] = useState<string>("");
  const [creatingSnapshot, setCreatingSnapshot] = useState(false);
  const [restoringId, setRestoringId] = useState<string | null>(null);
  const [pendingAction, setPendingAction] = useState<{ type: "restore" | "delete-snap" | "delete-company"; id: string } | null>(null);

  // Register new client company form
  const [showAddCompany, setShowAddCompany] = useState(false);
  const [newCompanyName, setNewCompanyName] = useState("");
  const [newCompanyScope, setNewCompanyScope] = useState("Full Vertical RMG ERP Implementation");
  const [newCompanyEmail, setNewCompanyEmail] = useState("");
  const [savingCompany, setSavingCompany] = useState(false);

  // Setup Guide Tab
  const [guideLang, setGuideLang] = useState<"bn" | "en">("bn");
  const [activeTemplateTab, setActiveTemplateTab] = useState<"docker" | "env" | "rclone">("docker");
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const [testingS3, setTestingS3] = useState(false);
  const [connectionResult, setConnectionResult] = useState<SiaConnectionTestResult | null>(null);
  const [s3Objects, setS3Objects] = useState<SiaS3ObjectItem[]>([]);
  const [s3ListError, setS3ListError] = useState<string | null>(null);
  const [loadingS3Objects, setLoadingS3Objects] = useState(false);

  const loadS3Objects = useCallback(async (prefix = "companies/") => {
    setLoadingS3Objects(true);
    try {
      const res = await fetchSiaS3BucketObjects(prefix);
      setS3Objects(res.objects || []);
      setS3ListError(res.ok ? null : res.error || null);
    } catch (err: any) {
      setS3Objects([]);
      setS3ListError(err?.message || null);
    } finally {
      setLoadingS3Objects(false);
    }
  }, []);

  const loadOverview = useCallback(async () => {
    setLoading(true);
    try {
      const data = await fetchSiaVaultOverview();
      setStatus(data.status);
      setCompanies(data.companies || []);
      setSnapshots(data.snapshots || []);
      setTemplates(data.templates || null);
      if (data.companies?.length && !data.companies.some((c) => c.companySlug === selectedSlug)) {
        setSelectedSlug(data.companies[0].companySlug);
      }
      if (data.status?.isLiveCloudConfigured) {
        loadS3Objects("companies/");
      } else {
        setS3Objects([]);
        setS3ListError(null);
      }
    } catch (err: any) {
      toast.error(err?.message || "Failed to load Sia Storage Vault");
    } finally {
      setLoading(false);
    }
  }, [selectedSlug, loadS3Objects]);

  useEffect(() => {
    loadOverview();
  }, [loadOverview]);

  const handleBackupToSia = async () => {
    if (!selectedSlug) return;
    setCreatingSnapshot(true);
    try {
      const res = await triggerBackupToSia(
        selectedSlug,
        snapshotNote.trim() || "Full Application State Disaster Recovery Backup"
      );
      setSnapshotNote("");
      if (res.uploadedToLiveSia) {
        toast.success(
          `Backup to Sia complete! Serialized ${res.snapshot.totalRecords.toLocaleString()} records & uploaded to S3 bucket.`
        );
      } else if (res.warning) {
        toast.warning(res.warning);
      } else {
        toast.success(
          `Serialized & encrypted ${res.snapshot.totalRecords.toLocaleString()} records into AES-256 vault.`
        );
      }
      await loadOverview();
    } catch (err: any) {
      toast.error(err?.message || "Backup to Sia failed");
    } finally {
      setCreatingSnapshot(false);
    }
  };

  const handleTestConnection = async () => {
    setTestingS3(true);
    try {
      const res = await testSiaBucketConnection();
      setConnectionResult(res);
      if (res.connected) {
        toast.success(res.message);
        loadS3Objects("companies/");
      } else {
        toast.warning(res.message);
      }
    } catch (err: any) {
      toast.error(err?.message || "Sia S3 connection test failed");
    } finally {
      setTestingS3(false);
    }
  };

  const handleRegisterCompany = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newCompanyName.trim()) return;
    setSavingCompany(true);
    try {
      const created = await registerSiaCompanyVault({
        companyName: newCompanyName.trim(),
        industryScope: newCompanyScope.trim(),
        contactEmail: newCompanyEmail.trim(),
      });
      setNewCompanyName("");
      setNewCompanyEmail("");
      setShowAddCompany(false);
      setSelectedSlug(created.companySlug);
      toast.success(`Registered client company "${created.companyName}" (50 GB Free Sia Vault prefix created).`);
      await loadOverview();
    } catch (err: any) {
      toast.error(err?.message || "Could not add company");
    } finally {
      setSavingCompany(false);
    }
  };

  const handleDeleteCompany = async (slug: string, name: string) => {
    if (companies.length <= 1) {
      toast.error("At least one active company vault must remain.");
      return;
    }
    if (pendingAction?.type !== "delete-company" || pendingAction.id !== slug) {
      setPendingAction({ type: "delete-company", id: slug });
      toast.info(`Click again to confirm removing "${name}" from company vault list.`);
      return;
    }
    setPendingAction(null);
    try {
      await deleteSiaCompanyVault(slug);
      toast.success(`Removed "${name}" from company vault list.`);
      await loadOverview();
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  const handleRestoreSnapshot = async (snap: SiaSnapshotClient) => {
    if (pendingAction?.type !== "restore" || pendingAction.id !== snap.id) {
      setPendingAction({ type: "restore", id: snap.id });
      toast.info(`Click "Confirm Restore" to decrypt & restore ${snap.totalRecords.toLocaleString()} records.`);
      return;
    }
    setPendingAction(null);
    setRestoringId(snap.id);
    try {
      const res = await restoreCompanySiaSnapshot(snap.id);
      toast.success(
        `Restored ${res.restoredRecords.toLocaleString()} records across ${res.restoredCollections} ERP tables (SHA-256 verified)!`
      );
    } catch (err: any) {
      toast.error(err?.message || "Restore failed");
    } finally {
      setRestoringId(null);
    }
  };

  const handleDeleteSnapshot = async (snap: SiaSnapshotClient) => {
    if (pendingAction?.type !== "delete-snap" || pendingAction.id !== snap.id) {
      setPendingAction({ type: "delete-snap", id: snap.id });
      toast.info(`Click again to confirm deleting "${snap.fileName}".`);
      return;
    }
    setPendingAction(null);
    try {
      await deleteCompanySiaSnapshot(snap.id);
      toast.success("Snapshot removed.");
      await loadOverview();
    } catch (err: any) {
      toast.error(err?.message || "Delete failed");
    }
  };

  const handleCopy = (text: string, key: string, label: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    toast.success(`${label} copied!`);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const selectedCompany = companies.find((c) => c.companySlug === selectedSlug) || companies[0];
  const filteredSnapshots = selectedCompany
    ? snapshots.filter((s) => s.companySlug === selectedCompany.companySlug)
    : snapshots;

  const quotaBytes = 50 * 1024 * 1024 * 1024;
  const usedPct = selectedCompany
    ? Math.min(100, Number(((selectedCompany.usedBytes / quotaBytes) * 100).toFixed(4)))
    : 0;

  return (
    <div className="space-y-6 font-sans">
      {/* Header Banner */}
      <div className="bg-slate-900 border border-slate-800 rounded-2xl p-6 text-white">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2.5 py-0.5 rounded bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-bold uppercase tracking-wider">
                Sia Storage • 50 GB Free Tier / Company
              </span>
              <span className="px-2.5 py-0.5 rounded bg-slate-800 text-slate-300 border border-slate-700 text-[10px] font-bold uppercase tracking-wider">
                Zero-Knowledge AES-256-GCM + SigV4 S3
              </span>
            </div>
            <h3 className="text-xl font-bold tracking-tight flex items-center gap-2">
              <Cloud className="text-emerald-400" size={22} />
              Sia Storage Free Multi-Company ERP Database Vault
            </h3>
            <p className="text-xs text-slate-300 max-w-3xl leading-relaxed">
              যেকোনো কোম্পানির জন্য ERP Implementation করার সময় তাদের সম্পূর্ণ ডাটাবেইজ (Orders, Daily Logs, Buyer Bank, Sewing, Wash, Merchandising) <strong>AES-256-GCM এনক্রিপ্ট</strong> করে <strong>Sia Storage Free 50 GB</strong>-এ আলাদা কোম্পানি ফোল্ডারে সংরক্ষণ ও ১-ক্লিকে রিস্টোর করুন।
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={handleTestConnection}
              disabled={testingS3}
              className="px-3.5 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-100 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
            >
              <ShieldCheck size={14} className="text-emerald-400" />
              {testingS3 ? "Testing S3..." : "Test S3 Bucket"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddCompany((v) => !v)}
              className="px-4 py-2.5 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
            >
              <Plus size={14} />
              Add Client Company
            </button>
            <button
              type="button"
              onClick={handleBackupToSia}
              disabled={creatingSnapshot || !selectedCompany}
              className="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs uppercase tracking-wider flex items-center gap-2 transition-colors cursor-pointer disabled:opacity-50"
            >
              <RefreshCw className={creatingSnapshot ? "animate-spin" : ""} size={15} />
              {creatingSnapshot
                ? "Serializing & Uploading..."
                : "Backup to Sia"}
            </button>
          </div>
        </div>
        {connectionResult && (
          <div
            className={cn(
              "mt-4 px-3.5 py-2 rounded-lg text-xs border flex items-center justify-between gap-2",
              connectionResult.connected
                ? "bg-emerald-950/60 border-emerald-700 text-emerald-200"
                : "bg-amber-950/60 border-amber-700 text-amber-200"
            )}
          >
            <span>{connectionResult.message}</span>
            <span className="font-mono text-[10.5px] opacity-80">
              {connectionResult.endpoint} • Bucket: {connectionResult.bucket}
            </span>
          </div>
        )}
      </div>

      {/* Live Server Connection Status KPIs */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Sia S3 Gateway Status</div>
          <div className="mt-1.5 text-base font-bold text-slate-900 flex items-center gap-1.5">
            {status?.isLiveCloudConfigured ? (
              <>
                <CheckCircle2 size={16} className="text-emerald-600" />
                <span>Live Sia S3 Connected</span>
              </>
            ) : (
              <>
                <HardDrive size={16} className="text-amber-600" />
                <span>Encrypted Staging Ready</span>
              </>
            )}
          </div>
          <div className="text-[11px] text-slate-500 mt-1 font-mono truncate">
            Bucket: {status?.bucket || "erp-company-vault"} ({status?.region || "us-east-1"})
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500 uppercase">Free Tier Quota / Company</div>
          <div className="mt-1.5 text-base font-bold text-emerald-700">
            50 GB Free (sia.storage)
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Used: <strong className="font-mono">{formatBytes(selectedCompany?.usedBytes || 0)}</strong> ({usedPct}%)
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center justify-between">
            <span>Zero-Knowledge Security</span>
            <Lock size={14} className="text-indigo-600" />
          </div>
          <div className="mt-1.5 text-base font-bold text-slate-900">AES-256-GCM + SHA-256</div>
          <div className="text-[11px] text-indigo-700 font-medium mt-1">
            Server-side Env Secrets Only (No UI Keys)
          </div>
        </div>

        <div className="bg-white p-4 rounded-xl border border-slate-200">
          <div className="text-[11px] font-bold text-slate-500 uppercase flex items-center justify-between">
            <span>Managed Client Companies</span>
            <Building2 size={14} className="text-blue-600" />
          </div>
          <div className="mt-1.5 text-base font-bold text-slate-900">
            {companies.length} Companies • {snapshots.length} Snapshots
          </div>
          <div className="text-[11px] text-slate-500 mt-1">
            Total Vault: <strong className="font-mono">{formatBytes(status?.totalUsedBytes || 0)}</strong>
          </div>
        </div>
      </div>

      {/* Add Client Company Panel */}
      {showAddCompany && (
        <form
          onSubmit={handleRegisterCompany}
          className="bg-white border border-blue-200 rounded-xl p-5 grid grid-cols-1 md:grid-cols-4 gap-3 items-end"
        >
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Client Company Name *
            </label>
            <input
              type="text"
              value={newCompanyName}
              onChange={(e) => setNewCompanyName(e.target.value)}
              placeholder="e.g. Dhaka Knitwear Ltd"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
              required
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              ERP Implementation Scope
            </label>
            <input
              type="text"
              value={newCompanyScope}
              onChange={(e) => setNewCompanyScope(e.target.value)}
              placeholder="e.g. Textile + Garments + Wash"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div>
            <label className="block text-[11px] font-bold text-slate-700 uppercase mb-1">
              Client Contact Email (Optional)
            </label>
            <input
              type="email"
              value={newCompanyEmail}
              onChange={(e) => setNewCompanyEmail(e.target.value)}
              placeholder="it@company.com"
              className="w-full px-3 py-2 border border-slate-300 rounded-lg text-xs"
            />
          </div>
          <div className="flex gap-2">
            <button
              type="submit"
              disabled={savingCompany}
              className="flex-1 py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold rounded-lg cursor-pointer disabled:opacity-50"
            >
              {savingCompany ? "Creating..." : "Create 50GB Vault"}
            </button>
            <button
              type="button"
              onClick={() => setShowAddCompany(false)}
              className="py-2 px-3 border border-slate-300 text-slate-700 text-xs font-bold rounded-lg cursor-pointer"
            >
              Cancel
            </button>
          </div>
        </form>
      )}

      {/* Company Switcher + Snapshot Note Bar */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Building2 size={14} className="text-blue-600" />
            Client Company Database Vaults (Isolated S3 Prefixes)
          </div>
          <button
            type="button"
            onClick={loadOverview}
            disabled={loading}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer"
          >
            <RefreshCw size={12} className={loading ? "animate-spin" : ""} /> Refresh
          </button>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
          {companies.map((c) => {
            const active = selectedCompany?.companySlug === c.companySlug;
            return (
              <div
                key={c.companySlug}
                onClick={() => setSelectedSlug(c.companySlug)}
                className={cn(
                  "p-3.5 rounded-xl border cursor-pointer transition-colors",
                  active
                    ? "bg-emerald-50/60 border-emerald-500 ring-1 ring-emerald-200"
                    : "bg-slate-50/70 border-slate-200 hover:border-slate-300"
                )}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-xs font-bold text-slate-900 truncate">{c.companyName}</div>
                    <div className="text-[10.5px] font-mono text-slate-500 truncate">{c.siaBucketPrefix}</div>
                  </div>
                  {companies.length > 1 && (
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteCompany(c.companySlug, c.companyName);
                      }}
                      className="p-1 text-slate-400 hover:text-rose-600 cursor-pointer"
                      title="Remove company from vault list"
                    >
                      <Trash2 size={13} />
                    </button>
                  )}
                </div>
                <div className="mt-2 flex items-center justify-between text-[11px] text-slate-600">
                  <span>{c.snapshotCount} snapshots</span>
                  <span className="font-mono font-bold text-emerald-700">
                    {formatBytes(c.usedBytes)} / {c.quotaGb} GB Free
                  </span>
                </div>
              </div>
            );
          })}
        </div>

        <div className="flex flex-col sm:flex-row gap-2 pt-2 border-t border-slate-100">
          <input
            type="text"
            value={snapshotNote}
            onChange={(e) => setSnapshotNote(e.target.value)}
            placeholder="Optional disaster recovery label (e.g. Month-End Closing / Pre-Migration Snapshot)..."
            className="flex-1 px-3 py-2 bg-slate-50 border border-slate-300 rounded-lg text-xs"
          />
          <button
            type="button"
            onClick={handleBackupToSia}
            disabled={creatingSnapshot || !selectedCompany}
            className="px-4 py-2 rounded-lg bg-slate-900 hover:bg-emerald-600 text-white text-xs font-bold inline-flex items-center justify-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
          >
            <Database size={14} />
            {creatingSnapshot ? "Backing Up..." : "Backup to Sia (Serialize & Upload S3)"}
          </button>
        </div>
      </div>

      {/* Live S3-Compatible Sia Bucket Disaster Recovery Objects */}
      <div className="bg-white border border-slate-200 rounded-xl p-4 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <div className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center gap-1.5">
            <Cloud size={14} className="text-emerald-600" />
            Live S3-Compatible Sia Bucket Objects ({status?.bucket || "erp-company-vault"})
          </div>
          <button
            type="button"
            onClick={() => loadS3Objects("companies/")}
            disabled={loadingS3Objects || !status?.isLiveCloudConfigured}
            className="text-xs font-bold text-slate-600 hover:text-slate-900 inline-flex items-center gap-1 cursor-pointer disabled:opacity-40"
          >
            <RefreshCw size={12} className={loadingS3Objects ? "animate-spin" : ""} /> List S3 Objects
          </button>
        </div>
        {!status?.isLiveCloudConfigured ? (
          <p className="text-xs text-slate-500">
            Configure <code className="bg-slate-100 px-1 rounded">SIA_S3_ENDPOINT</code>,{" "}
            <code className="bg-slate-100 px-1 rounded">SIA_S3_ACCESS_KEY</code>, and{" "}
            <code className="bg-slate-100 px-1 rounded">SIA_S3_SECRET_KEY</code> in server environment variables to browse and upload live S3 objects.
          </p>
        ) : s3ListError ? (
          <p className="text-xs text-amber-700">{s3ListError}</p>
        ) : s3Objects.length === 0 ? (
          <p className="text-xs text-slate-500">No objects listed yet in the Sia S3 bucket. Click &quot;Backup to Sia&quot; to upload an encrypted state archive.</p>
        ) : (
          <div className="max-h-40 overflow-y-auto divide-y divide-slate-100 border border-slate-200 rounded-lg">
            {s3Objects.map((obj) => (
              <div key={obj.key} className="px-3 py-1.5 flex items-center justify-between gap-3 text-xs">
                <span className="font-mono text-slate-800 truncate">{obj.key}</span>
                <span className="font-mono text-[11px] text-slate-500 shrink-0">
                  {formatBytes(obj.size)} {obj.lastModified ? `• ${new Date(obj.lastModified).toLocaleString()}` : ""}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Snapshots Table & Free 50GB Setup Guide */}
      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6">
        {/* Encrypted Snapshots Ledger (2 cols) */}
        <div className="xl:col-span-2 bg-white rounded-xl border border-slate-200 overflow-hidden flex flex-col">
          <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
            <h4 className="font-bold text-slate-800 text-xs uppercase tracking-wider flex items-center gap-2">
              <ShieldCheck size={15} className="text-emerald-600" />
              Encrypted Database Snapshots ({selectedCompany?.companyName || "All"})
            </h4>
            <span className="text-[11px] font-mono text-slate-500">
              {filteredSnapshots.length} verified snapshots
            </span>
          </div>

          <div className="overflow-x-auto flex-1">
            <table className="w-full text-left text-xs text-slate-700">
              <thead className="bg-slate-100 border-b border-slate-200 uppercase font-bold text-[10px] text-slate-600">
                <tr>
                  <th className="px-4 py-2.5">Snapshot &amp; Key</th>
                  <th className="px-3 py-2.5 text-right">Records / Size</th>
                  <th className="px-3 py-2.5">Target &amp; Integrity</th>
                  <th className="px-4 py-2.5 text-right">Restore / Download</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredSnapshots.length === 0 ? (
                  <tr>
                    <td colSpan={4} className="px-6 py-10 text-center text-slate-400">
                      No encrypted database snapshots created for this company yet. Click <strong>Create Encrypted Snapshot Now</strong> above.
                    </td>
                  </tr>
                ) : (
                  filteredSnapshots.map((snap) => (
                    <tr key={snap.id} className="hover:bg-slate-50">
                      <td className="px-4 py-3">
                        <div className="font-mono font-bold text-slate-900 truncate max-w-[240px]" title={snap.fileName}>
                          {snap.fileName}
                        </div>
                        <div className="text-[10.5px] text-slate-500">
                          {new Date(snap.createdAt).toLocaleString()} • by {snap.createdBy}
                          {snap.notes ? ` • ${snap.notes}` : ""}
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-mono">
                        <div className="font-bold text-slate-900">{snap.totalRecords.toLocaleString()} rows</div>
                        <div className="text-[10.5px] text-slate-500">
                          {formatBytes(snap.encryptedBytes)} ({snap.collectionsCount} tables)
                        </div>
                      </td>
                      <td className="px-3 py-3">
                        <span
                          className={cn(
                            "inline-block px-2 py-0.5 rounded text-[10px] font-bold border",
                            snap.storageTarget === "sia-s3-cloud"
                              ? "bg-emerald-50 text-emerald-800 border-emerald-200"
                              : "bg-blue-50 text-blue-800 border-blue-200"
                          )}
                        >
                          {snap.storageTarget === "sia-s3-cloud" ? "Sia S3 50GB Cloud" : "AES-256 Local Vault"}
                        </span>
                        <div className="text-[10px] font-mono text-slate-400 mt-0.5 truncate max-w-[140px]" title={snap.sha256}>
                          SHA256: {snap.sha256.slice(0, 14)}...
                        </div>
                      </td>
                      <td className="px-4 py-3 text-right whitespace-nowrap space-x-1">
                        <button
                          type="button"
                          onClick={() => handleRestoreSnapshot(snap)}
                          disabled={restoringId === snap.id}
                          className={cn(
                            "inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-white font-bold text-[11px] cursor-pointer disabled:opacity-50",
                            pendingAction?.type === "restore" && pendingAction.id === snap.id
                              ? "bg-amber-600 hover:bg-amber-500"
                              : "bg-emerald-600 hover:bg-emerald-500"
                          )}
                          title="Decrypt & Restore ERP DB"
                        >
                          <RotateCcw size={12} className={restoringId === snap.id ? "animate-spin" : ""} />
                          {pendingAction?.type === "restore" && pendingAction.id === snap.id ? "Confirm Restore" : "Restore"}
                        </button>
                        <button
                          type="button"
                          onClick={() => downloadCompanySiaSnapshot(snap.id, snap.fileName)}
                          className="inline-flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-700 border border-slate-300 text-[11px] font-bold cursor-pointer"
                          title="Download AES-256 Encrypted Vault File"
                        >
                          <Download size={12} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteSnapshot(snap)}
                          className={cn(
                            "inline-flex items-center gap-1 px-2 py-1.5 rounded-lg border text-[11px] font-bold cursor-pointer",
                            pendingAction?.type === "delete-snap" && pendingAction.id === snap.id
                              ? "bg-rose-600 text-white border-rose-600"
                              : "bg-rose-50 hover:bg-rose-100 text-rose-700 border-rose-200"
                          )}
                          title="Delete Snapshot"
                        >
                          <Trash2 size={12} />
                          {pendingAction?.type === "delete-snap" && pendingAction.id === snap.id && "Confirm"}
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Simple 3-Step Free 50GB Sia Setup Guide & Zero-Secret Templates (1 col) */}
        <div className="bg-white rounded-xl border border-slate-200 p-5 space-y-4">
          <div className="flex items-center justify-between">
            <h4 className="font-bold text-slate-900 text-sm flex items-center gap-2">
              <Terminal size={16} className="text-emerald-600" />
              Easy 50GB Free Sia Setup
            </h4>
            <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10.5px] font-bold">
              <button
                type="button"
                onClick={() => setGuideLang("bn")}
                className={cn("px-2 py-0.5 rounded cursor-pointer", guideLang === "bn" ? "bg-slate-900 text-white" : "text-slate-600")}
              >
                বাংলা
              </button>
              <button
                type="button"
                onClick={() => setGuideLang("en")}
                className={cn("px-2 py-0.5 rounded cursor-pointer", guideLang === "en" ? "bg-slate-900 text-white" : "text-slate-600")}
              >
                EN
              </button>
            </div>
          </div>

          {!status?.isLiveCloudConfigured && (
            <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-[11px] text-amber-900 flex items-start gap-2">
              <AlertCircle size={15} className="shrink-0 mt-0.5 text-amber-600" />
              <span>
                {guideLang === "bn"
                  ? "বর্তমানে AES-256 Encrypted Local Vault চালু আছে। অটো Sia 50GB ক্লাউড আপলোডের জন্য সার্ভারের .env বা Cloud Secrets-এ SIA_S3_* সেট করুন (নিরাপত্তার জন্য UI-তে কোনো API Key রাখা হয়নি)।"
                  : "Currently running in AES-256 Local Vault mode. To auto-upload to Sia 50GB Cloud, set SIA_S3_* variables in your server .env or Cloud Secrets."}
              </span>
            </div>
          )}

          <ol className="space-y-2.5 text-xs text-slate-700 leading-relaxed">
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0">
                1
              </span>
              <span>
                {guideLang === "bn" ? (
                  <>
                    কোম্পানির জন্য <strong>sia.storage</strong>-এ ফ্রি অ্যাকাউন্ট খুলুন—প্রতি অ্যাকাউন্টে <strong>৫০ জিবি ফ্রি</strong> এনক্রিপ্টেড স্টোরেজ (কোনো ক্রেডিট কার্ড বা ক্রিপ্টো লাগে না)।
                  </>
                ) : (
                  <>
                    Create a free account at <strong>sia.storage</strong> for each client company — includes <strong>50 GB Free</strong> encrypted storage (no credit card or crypto needed).
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0">
                2
              </span>
              <span>
                {guideLang === "bn" ? (
                  <>
                    Sia-এর অফিশিয়াল <strong>s3d</strong> S3 Gateway (নিচের Docker ফাইল) চালু করে <code>sia.storage</code> লিংক অনুমোদন করুন।
                  </>
                ) : (
                  <>
                    Run Sia&apos;s official <strong>s3d</strong> S3 Gateway (Docker Compose below) and approve the <code>sia.storage</code> link.
                  </>
                )}
              </span>
            </li>
            <li className="flex gap-2">
              <span className="w-5 h-5 rounded-full bg-emerald-100 text-emerald-800 font-bold text-[11px] flex items-center justify-center shrink-0">
                3
              </span>
              <span>
                {guideLang === "bn" ? (
                  <>
                    সার্ভারের <code>.env</code>-এ <code>SIA_S3_ENDPOINT</code>, <code>SIA_S3_ACCESS_KEY</code> ও <code>SIA_S3_SECRET_KEY</code> যোগ করলেই এই ERP সরাসরি Sia-তে ব্যাকআপ ও রিস্টোর করবে।
                  </>
                ) : (
                  <>
                    Set <code>SIA_S3_ENDPOINT</code>, <code>SIA_S3_ACCESS_KEY</code> &amp; <code>SIA_S3_SECRET_KEY</code> in server <code>.env</code>. The ERP will auto-sync &amp; restore directly from Sia.
                  </>
                )}
              </span>
            </li>
          </ol>

          {/* Zero-Secret Config Templates */}
          {templates && (
            <div className="space-y-2 pt-2 border-t border-slate-200">
              <div className="flex items-center justify-between gap-1">
                <div className="flex bg-slate-100 p-0.5 rounded-lg text-[10.5px] font-bold">
                  {(["docker", "env", "rclone"] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setActiveTemplateTab(t)}
                      className={cn(
                        "px-2 py-1 rounded uppercase cursor-pointer",
                        activeTemplateTab === t ? "bg-slate-900 text-white" : "text-slate-600"
                      )}
                    >
                      {t}
                    </button>
                  ))}
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopy(
                      activeTemplateTab === "docker"
                        ? templates.dockerComposeYml
                        : activeTemplateTab === "env"
                          ? templates.envSnippet
                          : templates.rcloneCmd,
                      activeTemplateTab,
                      `${activeTemplateTab.toUpperCase()} template`
                    )
                  }
                  className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-[10.5px] font-bold cursor-pointer"
                >
                  <Copy size={11} />
                  {copiedKey === activeTemplateTab ? "Copied" : "Copy"}
                </button>
              </div>
              <pre className="bg-slate-950 text-slate-200 p-3 rounded-lg text-[10.5px] font-mono overflow-x-auto max-h-48">
                {activeTemplateTab === "docker"
                  ? templates.dockerComposeYml
                  : activeTemplateTab === "env"
                    ? templates.envSnippet
                    : templates.rcloneCmd}
              </pre>
            </div>
          )}

          <div className="flex flex-wrap gap-2">
            <a
              href="https://sia.storage"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold"
            >
              Get 50GB Free <ExternalLink size={12} />
            </a>
            <a
              href="https://devs.sia.storage/docs"
              target="_blank"
              rel="noopener noreferrer"
              className="flex-1 inline-flex items-center justify-center gap-1.5 px-3 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-800 text-xs font-bold"
            >
              Sia Dev Docs <ExternalLink size={12} />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
