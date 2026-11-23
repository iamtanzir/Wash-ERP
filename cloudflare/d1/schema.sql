-- ============================================================================
-- ERP SYSTEM — Cloudflare D1 (Serverless SQLite) Production Schema
-- Supports all ERP modules: Core, Textile, Garments, Print & Emb, Wash,
-- Logistics, Dynamic Routing Engine, RBAC Users, Daily Logs & Buyer Data Bank.
--
-- Apply to Local D1:
--   npx wrangler d1 execute erp-system-d1 --local --file=./cloudflare/d1/schema.sql
--
-- Apply to Production Remote D1:
--   npx wrangler d1 execute erp-system-d1 --remote --file=./cloudflare/d1/schema.sql
-- ============================================================================

CREATE TABLE IF NOT EXISTS erp_documents (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_erp_documents_collection
  ON erp_documents (collection);

CREATE INDEX IF NOT EXISTS idx_erp_documents_updated
  ON erp_documents (collection, updated_at DESC);

CREATE TABLE IF NOT EXISTS erp_backup_snapshots (
  id TEXT PRIMARY KEY,
  module_scope TEXT NOT NULL,
  format TEXT NOT NULL,
  record_count INTEGER NOT NULL DEFAULT 0,
  exported_by TEXT NOT NULL,
  created_at TEXT NOT NULL
);
