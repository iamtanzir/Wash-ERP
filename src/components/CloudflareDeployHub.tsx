import React, { useState } from "react";
import {
  Check,
  Cloud,
  Copy,
  Database,
  Download,
  FileText,
  Globe,
  Layers,
  Server,
  ShieldCheck,
  Terminal,
  Zap,
} from "lucide-react";
import { toast } from "sonner";
import { cn } from "../lib/utils";

type CloudflareOptionKey = "workers-d1" | "tunnel" | "pages-demo";

const WRANGLER_TOML_PREVIEW = `name = "erp-system"
main = "worker/index.ts"
compatibility_date = "2025-05-01"
compatibility_flags = ["nodejs_compat"]

[assets]
directory = "./dist"
binding = "ASSETS"
not_found_handling = "single-page-application"
run_worker_first = ["/api/*", "/health"]

[vars]
DATABASE_MODE = "d1"
ERP_DEPLOYMENT_MODE = "cloudflare-workers-d1"

[[d1_databases]]
binding = "DB"
database_name = "erp-system-d1"
database_id = "REPLACE_WITH_YOUR_D1_DATABASE_ID"`;

const D1_SCHEMA_SQL = `CREATE TABLE IF NOT EXISTS erp_documents (
  collection TEXT NOT NULL,
  id TEXT NOT NULL,
  data TEXT NOT NULL,
  updated_at TEXT NOT NULL,
  PRIMARY KEY (collection, id)
);

CREATE INDEX IF NOT EXISTS idx_erp_documents_collection
  ON erp_documents (collection);

CREATE INDEX IF NOT EXISTS idx_erp_documents_updated
  ON erp_documents (collection, updated_at DESC);`;

function buildBanglaWordDocHtml(): string {
  return `<!DOCTYPE html>
<html xmlns:o="urn:schemas-microsoft-com:office:office"
      xmlns:w="urn:schemas-microsoft-com:office:word"
      xmlns="http://www.w3.org/TR/REC-html40" lang="bn">
<head>
<meta charset="utf-8" />
<title>ERP SYSTEM — সম্পূর্ণ Cloudflare ডিপ্লয়মেন্ট সেটআপ গাইড (বাংলা)</title>
<style>
  body { font-family: 'Nirmala UI', 'Kalpurush', 'Noto Sans Bengali', Arial, sans-serif; color: #0f172a; line-height: 1.65; margin: 28px; font-size: 11.5pt; }
  h1 { color: #1d4ed8; border-bottom: 2px solid #1d4ed8; padding-bottom: 6px; font-size: 18pt; }
  h2 { color: #0f172a; background: #eff6ff; padding: 7px 10px; border-left: 4px solid #2563eb; margin-top: 20px; font-size: 13.5pt; }
  h3 { color: #0369a1; margin-top: 14px; font-size: 12pt; }
  pre { background: #0f172a; color: #f8fafc; padding: 10px 14px; font-family: Consolas, monospace; font-size: 9.5pt; white-space: pre-wrap; border-radius: 6px; }
  code { background: #e2e8f0; padding: 1px 4px; font-family: Consolas, monospace; font-size: 9.5pt; }
  table { border-collapse: collapse; width: 100%; margin: 12px 0; }
  th, td { border: 1px solid #cbd5e1; padding: 8px; text-align: left; }
  th { background: #1e293b; color: #ffffff; }
  .badge { font-weight: bold; color: #047857; }
</style>
</head>
<body>
<h1>ERP SYSTEM — সম্পূর্ণ Cloudflare ডিপ্লয়মেন্ট সেটআপ গাইড (বাংলা)</h1>
<p>এই ডকুমেন্টে <strong>ERP SYSTEM</strong> (Core, Textile, Garments, Print &amp; Emb, Wash, Logistics, Dynamic Routing Engine ও Microsoft Access Backup) প্রোডাকশনে ডিপ্লয় করার <strong>৩টি Cloudflare অপশন</strong> ধাপে ধাপে দেওয়া হলো:</p>

<table>
  <tr>
    <th>অপশন</th>
    <th>আর্কিটেকচার</th>
    <th>ব্যবহারের উপযোগিতা</th>
  </tr>
  <tr>
    <td><strong>Option 1 (ডিফল্ট)</strong></td>
    <td>১০০% পিওর Cloudflare Workers + D1 Database</td>
    <td>কোনো আলাদা সার্ভার ছাড়াই সম্পূর্ণ Cloudflare Edge-এ গ্লোবাল প্রোডাকশন</td>
  </tr>
  <tr>
    <td><strong>Option 2 (১-ক্লিক)</strong></td>
    <td>Cloudflare Tunnel + ফ্যাক্টরি PC / Oracle Free VPS</td>
    <td>অফলাইন-ফার্স্ট ফ্যাক্টরি SQLite + ১-ক্লিকে স্থায়ী HTTPS কাস্টম ডোমেইন</td>
  </tr>
  <tr>
    <td><strong>Option 3 (Demo)</strong></td>
    <td>Cloudflare Pages + Cloud Node.js Backend</td>
    <td>সুপার-ফাস্ট CDN Frontend + আলাদা Cloud Backend (Render/Railway/VPS)</td>
  </tr>
</table>

<h2>Option 1 (ডিফল্ট): ১০০% পিওর Cloudflare Workers + Cloudflare D1 Database</h2>
<p>প্রজেক্টের রুট ফোল্ডারে <code>wrangler.toml</code>, <code>worker/index.ts</code>, <code>worker/d1Adapter.ts</code> এবং <code>cloudflare/d1/schema.sql</code> ইতিমধ্যেই প্রস্তুত আছে।</p>

<h3>ধাপ ১: ডিপেন্ডেন্সি ইনস্টল ও Cloudflare লগইন</h3>
<pre>npm install
npx wrangler login</pre>

<h3>ধাপ ২: Cloudflare D1 ডাটাবেজ তৈরি করুন</h3>
<pre>npx wrangler d1 create erp-system-d1</pre>
<p>টার্মিনালে প্রাপ্ত <code>database_id</code> কপি করে <code>wrangler.toml</code> ফাইলের <code>REPLACE_WITH_YOUR_D1_DATABASE_ID</code> অংশে বসিয়ে সেভ করুন।</p>

<h3>ধাপ ৩: D1 স্কিমা ইমপোর্ট করুন</h3>
<pre>npx wrangler d1 execute erp-system-d1 --remote --file=./cloudflare/d1/schema.sql</pre>

<h3>ধাপ ৪: JWT সিকিউরিটি সিক্রেট সেট করুন</h3>
<pre>npx wrangler secret put JWT_SECRET</pre>
<p>কমপক্ষে ৩২ অক্ষরের একটি শক্তিশালী সিক্রেট কী দিয়ে Enter চাপুন।</p>

<h3>ধাপ ৫: বিল্ড ও ডিপ্লয় করুন</h3>
<pre>npm run build
npx wrangler deploy</pre>
<p>ডিপ্লয় শেষ হলে প্রাপ্ত <code>https://erp-system.&lt;subdomain&gt;.workers.dev/login</code> লিংকে গিয়ে প্রথমবার <strong>Super Admin</strong> অ্যাকাউন্ট তৈরি করুন।</p>

<h3>ধাপ ৬: D1 Global Read Replication (Sessions API — বিল্ট-ইন!)</h3>
<p>এই প্রজেক্টের Worker-এ Cloudflare-এর অফিসিয়াল <strong>D1 Sessions API</strong> (<code>env.DB.withSession(bookmark)</code>, <code>session.getBookmark()</code>, <code>x-d1-bookmark</code> Header + <code>HttpOnly</code> Cookie) আগে থেকেই যুক্ত করা আছে। সাধারণ রিডগুলো <code>first-unconstrained</code> দিয়ে নিকটতম Read Replica থেকে চলে এবং রাইট/লগইন <code>first-primary</code> ও সেশন বুকমার্ক দিয়ে ১০০% Sequential Consistency বজায় রাখে। চালু করতে Cloudflare Dashboard → <strong>D1 → erp-system-d1 → Settings → Read Replication → Enable</strong> ক্লিক করুন।</p>

<h3>ধাপ ৭: কাস্টম ডোমেইন ও D1 ব্যাকআপ</h3>
<p>Cloudflare Dashboard → <strong>Workers &amp; Pages → erp-system → Settings → Domains &amp; Routes</strong> থেকে <code>erp.yourcompany.com</code> যুক্ত করুন। D1 ব্যাকআপ নিতে রান করুন:</p>
<pre>npx wrangler d1 export erp-system-d1 --remote --output=erp_d1_backup.sql</pre>

<h2>Option 2 (১-ক্লিক ডিপ্লয়মেন্ট): Cloudflare Tunnel + ফ্যাক্টরি PC / Oracle Free VPS</h2>

<h3>২(ক). ফ্যাক্টরি PC (Windows) — ১-ক্লিক রান</h3>
<pre>powershell -ExecutionPolicy Bypass -File .\\deploy\\cloudflare-tunnel\\deploy-windows-1click.ps1</pre>
<p>স্থায়ী কাস্টম ডোমেইনের জন্য Cloudflare Zero Trust → Networks → Tunnels থেকে টোকেন নিয়ে রান করুন:</p>
<pre>$env:CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে"
powershell -ExecutionPolicy Bypass -File .\\deploy\\cloudflare-tunnel\\deploy-windows-1click.ps1</pre>

<h3>২(খ). Oracle Cloud Always-Free Ubuntu VPS — ১-ক্লিক ২৪/৭ রান</h3>
<pre>chmod +x deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে" ./deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh</pre>
<p>এই স্ক্রিপ্টটি Node.js 22 LTS, PM2 (24/7 অটো রিস্টার্ট), লোকাল SQLite ও স্থায়ী <code>cloudflared</code> সার্ভিস অটোমেটিক সেটআপ করে।</p>

<h2>Option 3 (Demo): Cloudflare Pages + Cloud Backend</h2>
<p>প্রজেক্টে <code>public/_redirects</code> এবং <code>functions/api/[[path]].ts</code> API Proxy রেডি করা আছে।</p>
<ol>
  <li>Cloudflare Dashboard → <strong>Workers &amp; Pages → Create → Pages → Connect to Git</strong>।</li>
  <li><strong>Build command:</strong> <code>npm run build</code> এবং <strong>Build output directory:</strong> <code>dist</code> দিন।</li>
  <li><strong>Settings → Environment Variables</strong>-এ <code>BACKEND_API_URL</code> = আপনার ব্যাকএন্ড URL (যেমন <code>https://api.yourcompany.com</code>) সেট করে ডিপ্লয় করুন।</li>
</ol>
<pre>npm run build
npx wrangler pages deploy dist --project-name=erp-system-pages --config=deploy/cloudflare-pages/wrangler.pages.toml</pre>

<h2>সিকিউরিটি ও রক্ষণাবেক্ষণ চেকলিস্ট</h2>
<ul>
  <li><strong>Super Admin লক:</strong> প্রথমবার <code>/login</code> থেকে Super Admin তৈরি হলে পাবলিক সেটআপ স্বয়ংক্রিয়ভাবে লক হয়ে যায়।</li>
  <li><strong>মডিউল আইসোলেশন (RBAC):</strong> এক মডিউলের ইউজার অন্য মডিউলের ডেটা দেখতে বা অ্যাক্সেস করতে পারবে না।</li>
  <li><strong>Microsoft Access ব্যাকআপ:</strong> ERP-এর <strong>MS Access Backup</strong> থেকে নিয়মিত মডিউল অনুযায়ী <code>.xml</code> / <code>.accdb</code> ব্যাকআপ সংরক্ষণ করুন।</li>
</ul>
</body>
</html>`;
}

export default function CloudflareDeployHub() {
  const [activeOption, setActiveOption] = useState<CloudflareOptionKey>("workers-d1");
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const copyText = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      toast.success("Copied command to clipboard");
      window.setTimeout(() => setCopiedId(null), 1800);
    } catch {
      toast.error("Copy failed — select and copy manually");
    }
  };

  const triggerDownload = (filename: string, content: string, mime: string) => {
    const blob = new Blob([content], { type: mime });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    window.URL.revokeObjectURL(url);
    a.remove();
    toast.success(`Downloaded ${filename}`);
  };

  const downloadBanglaDoc = () => {
    const html = "\uFEFF" + buildBanglaWordDocHtml();
    triggerDownload(
      "ERP_SYSTEM_Cloudflare_Setup_Guide_Bangla.doc",
      html,
      "application/msword;charset=utf-8"
    );
  };

  const downloadBanglaMd = async () => {
    try {
      const res = await fetch("/docs/CLOUDFLARE_SETUP_GUIDE_BANGLA.md");
      if (!res.ok) throw new Error("Unable to fetch Markdown guide");
      const text = await res.text();
      triggerDownload(
        "ERP_SYSTEM_Cloudflare_Setup_Guide_Bangla.md",
        text,
        "text/markdown;charset=utf-8"
      );
    } catch {
      toast.error("Failed to download Markdown guide");
    }
  };

  const CodeBlock = ({ id, title, code }: { id: string; title: string; code: string }) => (
    <div className="rounded-xl border border-slate-200 overflow-hidden bg-slate-950 text-slate-100">
      <div className="px-3.5 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between gap-2">
        <span className="text-[11px] font-bold text-slate-300">{title}</span>
        <button
          type="button"
          onClick={() => copyText(id, code)}
          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-800 hover:bg-slate-700 text-[11px] font-semibold text-sky-300 cursor-pointer transition-colors"
        >
          {copiedId === id ? <Check size={12} /> : <Copy size={12} />}
          <span>{copiedId === id ? "Copied" : "Copy"}</span>
        </button>
      </div>
      <pre className="p-3.5 text-xs font-mono overflow-x-auto leading-relaxed text-sky-100">
        {code}
      </pre>
    </div>
  );

  return (
    <div className="space-y-6">
      {/* Header & Bangla Doc Download Strip */}
      <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6">
        <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
          <div className="flex items-start gap-3.5">
            <div className="w-12 h-12 rounded-xl bg-orange-600 text-white flex items-center justify-center shrink-0">
              <Cloud size={24} />
            </div>
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="text-xl font-extrabold text-slate-900 tracking-tight">
                  Cloudflare Production Deployment Suite
                </h2>
                <span className="px-2.5 py-0.5 rounded-md text-[10px] font-black uppercase tracking-wider bg-orange-50 text-orange-700 border border-orange-200">
                  Default: Workers + D1
                </span>
              </div>
              <p className="text-xs text-slate-500 mt-1">
                Ready for real-world deployment: Option 1 Pure Cloudflare Workers + D1 (Default), Option 2 1-Click Tunnel (PC / Oracle Free VPS), and Option 3 Cloudflare Pages + Cloud Backend (Demo).
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            <button
              type="button"
              onClick={downloadBanglaDoc}
              className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-blue-700 hover:bg-blue-800 text-white text-xs font-bold cursor-pointer transition-colors shrink-0"
            >
              <FileText size={15} />
              <span>Download Bangla Guide (.doc)</span>
            </button>
            <button
              type="button"
              onClick={downloadBanglaMd}
              className="inline-flex items-center gap-2 px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-800 text-xs font-bold cursor-pointer transition-colors shrink-0"
            >
              <Download size={14} />
              <span>Guide (.md)</span>
            </button>
          </div>
        </div>

        {/* Option Switcher Tabs */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 mt-5 pt-5 border-t border-slate-200">
          <button
            type="button"
            onClick={() => setActiveOption("workers-d1")}
            className={cn(
              "p-4 rounded-xl border text-left transition-all cursor-pointer",
              activeOption === "workers-d1"
                ? "bg-orange-50/70 border-orange-500 ring-1 ring-orange-500"
                : "bg-slate-50 border-slate-200 hover:bg-slate-100"
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-black uppercase text-orange-700 flex items-center gap-1.5">
                <Zap size={14} /> Option 1 (Default)
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-orange-600 text-white">
                PURE EDGE
              </span>
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              100% Cloudflare Workers + D1
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Hono Edge API + D1 SQLite + Static Assets via default <code>wrangler.toml</code>.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveOption("tunnel")}
            className={cn(
              "p-4 rounded-xl border text-left transition-all cursor-pointer",
              activeOption === "tunnel"
                ? "bg-emerald-50/70 border-emerald-500 ring-1 ring-emerald-500"
                : "bg-slate-50 border-slate-200 hover:bg-slate-100"
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-black uppercase text-emerald-700 flex items-center gap-1.5">
                <Server size={14} /> Option 2 (1-Click)
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-emerald-700 text-white">
                OFFLINE-FIRST
              </span>
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              Cloudflare Tunnel + PC / Oracle VPS
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              1-Click Windows (.ps1) &amp; Oracle Ubuntu (.sh) scripts with local SQLite + HTTPS domain.
            </p>
          </button>

          <button
            type="button"
            onClick={() => setActiveOption("pages-demo")}
            className={cn(
              "p-4 rounded-xl border text-left transition-all cursor-pointer",
              activeOption === "pages-demo"
                ? "bg-indigo-50/70 border-indigo-500 ring-1 ring-indigo-500"
                : "bg-slate-50 border-slate-200 hover:bg-slate-100"
            )}
          >
            <div className="flex items-center justify-between gap-2 mb-1">
              <span className="text-xs font-black uppercase text-indigo-700 flex items-center gap-1.5">
                <Layers size={14} /> Option 3 (Demo)
              </span>
              <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-700 text-white">
                SPLIT CDN
              </span>
            </div>
            <div className="text-sm font-extrabold text-slate-900">
              Cloudflare Pages + Cloud Backend
            </div>
            <p className="text-[11px] text-slate-600 mt-1">
              Global Pages UI + built-in <code>/api/*</code> edge proxy function to any Node backend.
            </p>
          </button>
        </div>
      </div>

      {/* OPTION 1: 100% PURE CLOUDFLARE WORKERS + D1 (DEFAULT) */}
      {activeOption === "workers-d1" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-base font-extrabold text-slate-900">
                Option 1 (Default): 100% Pure Cloudflare Workers + Cloudflare D1 Database
              </h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Runs Auth, Strict Module RBAC, Industrial ERP Suite, Dynamic Routing Engine, and MS Access Backup directly on Cloudflare Edge + D1 SQLite with built-in <strong>D1 Read Replication Sessions API</strong> (<code>withSession</code> + <code>x-d1-bookmark</code>).
              </p>
            </div>
            <div className="flex items-center gap-2 flex-wrap">
              <button
                type="button"
                onClick={() =>
                  triggerDownload("wrangler.toml", WRANGLER_TOML_PREVIEW, "text/plain;charset=utf-8")
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Download size={13} />
                wrangler.toml
              </button>
              <button
                type="button"
                onClick={() =>
                  triggerDownload("schema.sql", D1_SCHEMA_SQL, "application/sql;charset=utf-8")
                }
                className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 text-xs font-bold text-slate-700 cursor-pointer"
              >
                <Database size={13} />
                D1 schema.sql
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CodeBlock
              id="cf-step-1"
              title="Step 1 — Login & Create Cloudflare D1 Database"
              code={`npm install
npx wrangler login
npx wrangler d1 create erp-system-d1`}
            />
            <CodeBlock
              id="cf-step-2"
              title="Step 2 — Initialize D1 Schema & Set JWT Secret"
              code={`# Paste database_id into wrangler.toml first, then run:
npx wrangler d1 execute erp-system-d1 --remote --file=./cloudflare/d1/schema.sql
npx wrangler secret put JWT_SECRET`}
            />
            <CodeBlock
              id="cf-step-3"
              title="Step 3 — Build & Deploy to Cloudflare Edge"
              code={`npm run cf:deploy
# (runs: vite build && wrangler deploy)`}
            />
            <CodeBlock
              id="cf-step-4"
              title="Optional — Export Remote D1 Backup Anytime"
              code={`npx wrangler d1 export erp-system-d1 --remote --output=erp_d1_backup.sql`}
            />
          </div>

          <div className="p-4 rounded-xl bg-emerald-50 border border-emerald-200 flex items-start gap-3">
            <ShieldCheck size={18} className="text-emerald-700 shrink-0 mt-0.5" />
            <div className="text-xs text-emerald-950 leading-relaxed space-y-1">
              <div>
                <strong>Global Read Replication (Sessions API Built-In):</strong> Enable{" "}
                <strong>D1 → erp-system-d1 → Settings → Read Replication</strong> in Cloudflare Dashboard. Reads automatically hit the nearest global replica (<code>first-unconstrained</code>), while writes/logins use <code>first-primary</code> and return <code>x-d1-bookmark</code> (header + HttpOnly cookie) for read-your-writes consistency.
              </div>
              <div>
                <strong>First-Time Live Login:</strong> Visit{" "}
                <code>https://erp-system.&lt;your-subdomain&gt;.workers.dev/login</code> to create and lock your master <strong>Super Admin</strong> account.
              </div>
            </div>
          </div>
        </div>
      )}

      {/* OPTION 2: CLOUDFLARE TUNNEL + FACTORY PC / ORACLE FREE VPS (1-CLICK) */}
      {activeOption === "tunnel" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Option 2: 1-Click Cloudflare Tunnel + Factory PC (Windows) / Oracle Cloud Free VPS
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Zero code modifications required — runs full local SQLite + Node.js Express on Port 3000 with free HTTPS custom domain via Cloudflare Zero Trust Tunnel.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CodeBlock
              id="tunnel-win"
              title="Windows Factory PC — 1-Click PowerShell Deploy"
              code={`# Instant Free HTTPS Quick Tunnel:
powershell -ExecutionPolicy Bypass -File .\\deploy\\cloudflare-tunnel\\deploy-windows-1click.ps1

# Permanent Custom Domain (erp.yourcompany.com):
$env:CLOUDFLARE_TUNNEL_TOKEN="eyJh..."
powershell -ExecutionPolicy Bypass -File .\\deploy\\cloudflare-tunnel\\deploy-windows-1click.ps1`}
            />
            <CodeBlock
              id="tunnel-oracle"
              title="Oracle Cloud Always-Free Ubuntu — 1-Click 24/7 Deploy"
              code={`chmod +x deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh

# Installs Node 22 + PM2 + SQLite + Permanent cloudflared service:
CLOUDFLARE_TUNNEL_TOKEN="eyJh..." ./deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh`}
            />
          </div>

          <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-1.5">
            <div className="font-bold text-slate-900 flex items-center gap-1.5">
              <Terminal size={14} className="text-emerald-700" />
              Zero Trust Public Hostname Mapping (for Permanent Domain)
            </div>
            <p>
              In <strong>Cloudflare Zero Trust → Networks → Tunnels → Public Hostname</strong>, map{" "}
              <code>erp.yourcompany.com</code> → Service <code>HTTP</code> → URL{" "}
              <code>127.0.0.1:3000</code>. No router port forwarding or static IP needed.
            </p>
          </div>
        </div>
      )}

      {/* OPTION 3: CLOUDFLARE PAGES + CLOUD BACKEND (DEMO READY) */}
      {activeOption === "pages-demo" && (
        <div className="bg-white border border-slate-200 rounded-2xl p-5 md:p-6 space-y-5">
          <div>
            <h3 className="text-base font-extrabold text-slate-900">
              Option 3 (Demo / Split Architecture): Cloudflare Pages + Cloud Backend
            </h3>
            <p className="text-xs text-slate-500 mt-0.5">
              Serves the React UI from Cloudflare Pages CDN and transparently proxies all <code>/api/*</code> requests via built-in Pages Function to your Node.js backend.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
            <CodeBlock
              id="pages-cli"
              title="Deploy Demo to Cloudflare Pages via CLI"
              code={`npm run cf:pages:deploy
# Builds dist/ and deploys with deploy/cloudflare-pages/wrangler.pages.toml`}
            />
            <CodeBlock
              id="pages-env"
              title="Cloudflare Pages Dashboard Settings (Git Auto-Deploy)"
              code={`Build command:          npm run build
Build output directory: dist
Environment Variable:   BACKEND_API_URL = https://api.yourcompany.com`}
            />
          </div>

          <div className="p-4 rounded-xl bg-indigo-50 border border-indigo-200 flex items-start gap-3 text-xs text-indigo-950">
            <Globe size={18} className="text-indigo-700 shrink-0 mt-0.5" />
            <div>
              <strong>Built-In SPA &amp; API Proxy Ready:</strong> Includes SPA redirect rules and an edge{" "}
              <code>/api/*</code> proxy function that preserves JWT cookies &amp; Bearer tokens across any cloud Node.js backend (Render, Railway, Google Cloud Run, or Oracle VPS).
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
