/**
 * Client API Bridge for Sia Storage Free 50GB Multi-Company ERP Database Vault.
 * Zero hardcoded secrets or browser-stored API keys — all credentials stay strictly on the server.
 */

export interface SiaStatusResponse {
  isLiveCloudConfigured: boolean;
  bucket: string;
  region: string;
  endpointConfigured: boolean;
  encryptionConfigured: boolean;
  freeTierQuotaGb: number;
  companiesCount: number;
  snapshotsCount: number;
  totalUsedBytes: number;
}

export interface SiaCompanyVaultClient {
  id: string;
  companyName: string;
  companySlug: string;
  contactEmail?: string;
  industryScope: string;
  siaBucketPrefix: string;
  quotaGb: number;
  usedBytes: number;
  snapshotCount: number;
  lastSyncedAt: string | null;
  storageMode: "sia-s3-cloud" | "local-encrypted-vault";
  createdAt: string;
  createdBy: string;
}

export interface SiaSnapshotClient {
  id: string;
  companySlug: string;
  companyName: string;
  objectKey: string;
  fileName: string;
  createdAt: string;
  createdBy: string;
  plainBytes: number;
  encryptedBytes: number;
  sha256: string;
  totalRecords: number;
  collectionsCount: number;
  collectionSummary: Record<string, number>;
  storageTarget: "sia-s3-cloud" | "local-encrypted-vault";
  encryptionAlgo: "AES-256-GCM";
  status: "synced" | "staged-local";
  notes?: string;
}

export interface SiaSetupTemplates {
  envSnippet: string;
  dockerComposeYml: string;
  rcloneCmd: string;
}

function getAuthHeaders(extra?: Record<string, string>): Record<string, string> {
  const token = typeof window !== "undefined" ? localStorage.getItem("erp_token") : null;
  return {
    ...(extra || {}),
    ...(token ? { Authorization: `Bearer ${token}` } : {}),
  };
}

export async function fetchSiaVaultOverview(): Promise<{
  status: SiaStatusResponse;
  companies: SiaCompanyVaultClient[];
  snapshots: SiaSnapshotClient[];
  templates: SiaSetupTemplates;
}> {
  const res = await fetch("/api/sia/status", {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to load Sia Storage status");
  return data;
}

export async function registerSiaCompanyVault(payload: {
  companyName: string;
  companySlug?: string;
  contactEmail?: string;
  industryScope?: string;
}): Promise<SiaCompanyVaultClient> {
  const res = await fetch("/api/sia/companies", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to register company vault");
  return data.company;
}

export async function deleteSiaCompanyVault(companySlug: string): Promise<void> {
  const res = await fetch(`/api/sia/companies/${encodeURIComponent(companySlug)}`, {
    method: "DELETE",
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to delete company vault");
}

export async function createCompanySiaSnapshot(payload: {
  companySlug: string;
  notes?: string;
}): Promise<{ snapshot: SiaSnapshotClient; uploadedToLiveSia: boolean; warning?: string }> {
  const res = await fetch("/api/sia/snapshots/create", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify(payload),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to create encrypted Sia database snapshot");
  return data;
}

export async function restoreCompanySiaSnapshot(snapshotId: string): Promise<{
  restoredCollections: number;
  restoredRecords: number;
  verifiedSha256: string;
}> {
  const res = await fetch(`/api/sia/snapshots/${encodeURIComponent(snapshotId)}/restore`, {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to restore Sia snapshot");
  return data;
}

export async function deleteCompanySiaSnapshot(snapshotId: string): Promise<void> {
  const res = await fetch(`/api/sia/snapshots/${encodeURIComponent(snapshotId)}`, {
    method: "DELETE",
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to delete Sia snapshot");
}

export async function downloadCompanySiaSnapshot(snapshotId: string, fileName: string): Promise<void> {
  const res = await fetch(`/api/sia/snapshots/${encodeURIComponent(snapshotId)}/download`, {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    throw new Error(data.error || "Failed to download encrypted Sia vault snapshot");
  }
  const blob = await res.blob();
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export interface SiaS3ObjectItem {
  key: string;
  size: number;
  lastModified: string;
}

export interface SiaConnectionTestResult {
  connected: boolean;
  bucket: string;
  endpoint: string;
  statusCode: number;
  message: string;
}

export async function triggerBackupToSia(
  companySlug = "primary-erp-company",
  notes = "Full Application State Disaster Recovery Backup"
): Promise<{
  snapshot: SiaSnapshotClient;
  uploadedToLiveSia: boolean;
  s3Error?: string;
  warning?: string;
}> {
  const res = await fetch("/api/sia/backup-state", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
    body: JSON.stringify({ companySlug, notes }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Backup to Sia failed");
  return data;
}

export async function testSiaBucketConnection(): Promise<SiaConnectionTestResult> {
  const res = await fetch("/api/sia/test-connection", {
    method: "POST",
    credentials: "include",
    headers: getAuthHeaders({ "Content-Type": "application/json" }),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.message || data.error || "Connection test failed");
  return data;
}

export async function fetchSiaS3BucketObjects(prefix = "companies/"): Promise<{
  ok: boolean;
  bucket: string;
  objects: SiaS3ObjectItem[];
  error?: string;
}> {
  const res = await fetch(`/api/sia/s3-objects?prefix=${encodeURIComponent(prefix)}`, {
    credentials: "include",
    headers: getAuthHeaders(),
  });
  const data = await res.json();
  if (!res.ok) throw new Error(data.error || "Failed to list Sia S3 objects");
  return data;
}

