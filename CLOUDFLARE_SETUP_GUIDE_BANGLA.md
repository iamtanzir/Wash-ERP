# ERP SYSTEM — সম্পূর্ণ Cloudflare ডিপ্লয়মেন্ট সেটআপ গাইড (A-to-Z বাংলা ডকুমেন্টেশন)

এই গাইডটিতে **ERP SYSTEM** (Core, Textile, Garments, Print & Emb, Wash, Logistics, Dynamic Routing Engine ও Microsoft Access Backup) রিয়েল-ওয়ার্ল্ড ফ্যাক্টরি ও প্রোডাকশনে **Cloudflare** ব্যবহার করে ডিপ্লয় করার **৩টি সম্পূর্ণ মেথড** ধাপে ধাপে দেওয়া হয়েছে:

1. **Option 1 (ডিফল্ট / Default):** ১০০% পিওর **Cloudflare Workers + Cloudflare D1 Database** *(কোনো আলাদা সার্ভার ছাড়াই সম্পূর্ণ Cloudflare Edge-এ)*
2. **Option 2 (১-ক্লিক ডিপ্লয়মেন্ট):** **Cloudflare Tunnel + ফ্যাক্টরি PC (Windows) / Oracle Cloud Always-Free VPS** *(অফলাইন-ফার্স্ট + কাস্টম ডোমেইন + ১০০% ফ্রি)*
3. **Option 3 (Demo / Split Architecture):** **Cloudflare Pages (Frontend) + Cloud Backend** *(সুপার ফাস্ট CDN + আলাদা Node.js ব্যাকএন্ড)*

---

## পূর্বশর্ত (Requirements — সব অপশনের জন্য)
- আপনার কম্পিউটার বা সার্ভারে **Node.js v20 বা v22 LTS** ইনস্টল থাকতে হবে (`https://nodejs.org/`)।
- একটি ফ্রি **Cloudflare অ্যাকাউন্ট** (`https://dash.cloudflare.com/`)।
- প্রজেক্টের ফোল্ডারে টার্মিনাল / PowerShell ওপেন করে প্রথমে একবার রান করুন:
  ```bash
  npm install
  ```

---

# Option 1 (ডিফল্ট): ১০০% পিওর Cloudflare Workers + Cloudflare D1 Database

এই অপশনটি প্রজেক্টের **ডিফল্ট (`wrangler.toml`)** হিসেবে সেট করা আছে। এতে Frontend (`dist/`), Edge API (`worker/index.ts` — Hono), এবং Serverless SQLite Database (**Cloudflare D1**) সবকিছুই সরাসরি Cloudflare-এর গ্লোবাল নেটওয়ার্কে চলবে।

### ধাপ ১: Cloudflare Wrangler লগইন করুন
```bash
npx wrangler login
```
ব্রাউজারে Cloudflare পেজ খুলবে — **Allow** বাটনে ক্লিক করুন।

### ধাপ ২: Cloudflare D1 ডাটাবেজ তৈরি করুন
```bash
npx wrangler d1 create erp-system-d1
```
টার্মিনালে নিচের মতো একটি **`database_id`** দেখাবে:
```toml
database_id = "xxxxxxxx-xxxx-xxxx-xxxx-xxxxxxxxxxxx"
```
এই `database_id` কপি করে প্রজেক্টের রুট ফোল্ডারের **`wrangler.toml`** ফাইলের `REPLACE_WITH_YOUR_D1_DATABASE_ID` অংশে বসিয়ে সেভ করুন।

### ধাপ ৩: D1 ডাটাবেজ স্কিমা (Tables & Indexes) ইমপোর্ট করুন
```bash
npx wrangler d1 execute erp-system-d1 --remote --file=./cloudflare/d1/schema.sql
```
*(লোকাল টেস্ট করার জন্য `--remote`-এর বদলে `--local` ব্যবহার করতে পারেন)*

### ধাপ ৪: সিকিউরিটি সিক্রেট (`JWT_SECRET`) সেট করুন
সেশন ও লগইন টোকেন সুরক্ষিত রাখতে একটি শক্তিশালী সিক্রেট কী Cloudflare-এ সেট করুন:
```bash
npx wrangler secret put JWT_SECRET
```
টার্মিনাল প্রম্পট করলে কমপক্ষে ৩২ অক্ষরের একটি গোপন পাসফ্রেজ/হেক্স স্ট্রিং পেস্ট করে `Enter` চাপুন।

### ধাপ ৫: প্রজেক্ট বিল্ড ও Cloudflare Workers-এ ডিপ্লয় করুন
```bash
npm run build
npx wrangler deploy
```
কয়েক সেকেন্ডের মধ্যে আপনার লাইভ ইউআরএল তৈরি হয়ে যাবে:
`https://erp-system.<your-subdomain>.workers.dev`

### ধাপ ৬: প্রথমবার Super Admin অ্যাকাউন্ট তৈরি করুন
1. আপনার লাইভ ইউআরএল ওপেন করে `/login` পেজে যান।
2. যেহেতু D1 ডাটাবেজে শুরুতে ০ জন ইউজার থাকবে, স্ক্রিনে **First-Time Super User Setup** ফর্ম আসবে।
3. আপনার মাস্টার Super Admin ID ও পাসওয়ার্ড দিয়ে সাবমিট করুন — এরপর সেটআপ স্থায়ীভাবে লক হয়ে যাবে।

### কাস্টম ডোমেইন যুক্ত করা (যেমন: `erp.yourcompany.com`)
- Cloudflare Dashboard → **Workers & Pages** → `erp-system` → **Settings → Domains & Routes** → **Add Custom Domain** → `erp.yourcompany.com` লিখে সেভ করুন। অটোমেটিক ফ্রি SSL চালু হয়ে যাবে।

### গ্লোবাল স্পিডের জন্য D1 Read Replication (Sessions API — বিল্ট-ইন!)
আপনার Worker (`worker/d1Adapter.ts` ও `worker/index.ts`)-এ ইতিমধ্যেই Cloudflare-এর অফিসিয়াল **D1 Sessions API (`env.DB.withSession(bookmark)` + `session.getBookmark()`)** যুক্ত করা আছে:
- প্রতিটি রিড রিকোয়েস্ট **`first-unconstrained`** দিয়ে নিকটতম গ্লোবাল Read Replica থেকে মিলিসেকেন্ডে লোড হয়।
- প্রতিটি রাইট/লগইন রিকোয়েস্ট **`first-primary`** ব্যবহার করে এবং সর্বশেষ **`x-d1-bookmark`** (HTTP Header + `HttpOnly` Cookie) ক্লায়েন্টে পাঠিয়ে দেয়, ফলে **Read-Your-Own-Writes (Sequential Consistency)** ১০০% নিশ্চিত থাকে।
- চালু করতে: Cloudflare Dashboard → **Workers & Pages → D1 → `erp-system-d1` → Settings → Read Replication → Enable** ক্লিক করুন।

### D1 ডাটাবেজ ব্যাকআপ ও রিস্টোর কমান্ড
```bash
# সম্পূর্ণ D1 ডাটাবেজ SQL ফাইলে ডাউনলোড
npx wrangler d1 export erp-system-d1 --remote --output=erp_d1_backup.sql
```
এছাড়াও ERP-এর ভিতর থেকে **MS Access Backup (Module Filter)** ব্যবহার করে মডিউল অনুযায়ী `.xml`, `.xlsx`, `.sql`, এবং ১-ক্লিক `.accdb` ব্যাকআপ যেকোনো সময় ডাউনলোড করতে পারবেন।

---

# Option 2 (১-ক্লিক ডিপ্লয়মেন্ট): Cloudflare Tunnel + ফ্যাক্টরি PC / Oracle Free VPS

এই অপশনে আপনার পুরো Node.js + Express + লোকাল SQLite ডাটাবেজ ফ্যাক্টরি পিসিতে বা Oracle Cloud Always-Free সার্ভারে চলবে এবং **Cloudflare Tunnel** দিয়ে কোনো পোর্ট ফরওয়ার্ডিং বা পাবলিক আইপি ছাড়াই সারা বিশ্ব থেকে নিরাপদ HTTPS-এ অ্যাক্সেস করা যাবে।

## ২(ক). ফ্যাক্টরি PC (Windows) — ১-ক্লিক ডিপ্লয়মেন্ট
1. প্রজেক্ট ফোল্ডারে যান: `deploy\cloudflare-tunnel\deploy-windows-1click.ps1`
2. ফাইলটির উপর Right-Click করে **"Run with PowerShell"** ক্লিক করুন (অথবা PowerShell-এ রান করুন):
   ```powershell
   powershell -ExecutionPolicy Bypass -File .\deploy\cloudflare-tunnel\deploy-windows-1click.ps1
   ```
3. স্ক্রিপ্টটি স্বয়ংক্রিয়ভাবে:
   - `npm install` ও `npm run build` সম্পন্ন করবে,
   - `cloudflared` না থাকলে `winget` দিয়ে ইনস্টল করবে,
   - লোকাল SQLite মোডে পোর্ট `3000`-এ ERP চালু করবে,
   - ইনস্ট্যান্ট ফ্রি HTTPS লিংক (`https://xxxx.trycloudflare.com`) চালু করে দেবে।

### স্থায়ী কাস্টম ডোমেইন (Permanent Domain: `erp.yourcompany.com`) সেটআপ:
1. **Cloudflare Zero Trust Dashboard** (`https://one.dash.cloudflare.com/`) → **Networks → Tunnels → Create a tunnel** → **Cloudflared** নির্বাচন করুন।
2. টানেলের নাম দিন (যেমন `factory-erp`) → প্রদত্ত **Tunnel Token** (`eyJh...`) কপি করুন।
3. **Public Hostname** ট্যাবে গিয়ে যুক্ত করুন:
   - Subdomain: `erp` | Domain: `yourcompany.com`
   - Service Type: `HTTP` | URL: `127.0.0.1:3000`
4. এখন PowerShell-এ টোকেন দিয়ে ১-ক্লিক রান করুন:
   ```powershell
   $env:CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে"
   powershell -ExecutionPolicy Bypass -File .\deploy\cloudflare-tunnel\deploy-windows-1click.ps1
   ```

## ২(খ). Oracle Cloud Always-Free Ubuntu VPS — ১-ক্লিক ২৪/৭ ডিপ্লয়মেন্ট
Oracle Cloud Free Tier Ubuntu সার্ভারে SSH করে প্রজেক্ট ফোল্ডারে নিচের কমান্ডটি রান করুন:
```bash
chmod +x deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে" ./deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
```
স্ক্রিপ্টটি এক ক্লিকে **Node.js 22 LTS**, **PM2 (24/7 Auto-Restart)**, সিকিউর `.env`, **ERP Production Build** এবং স্থায়ী **`cloudflared` systemd সার্ভিস** চালু করে দেবে।

---

# Option 3 (Demo / Split Architecture): Cloudflare Pages + Cloud Backend

যদি আপনি Frontend (React UI) **Cloudflare Pages**-এ হোস্ট করতে চান এবং Backend (`server.ts`) আলাদা ক্লাউড সার্ভারে (Render / Railway / Cloud Run / Oracle VPS / Cloudflare Tunnel) রাখতে চান, তাহলে এই প্রজেক্টে ইতিমধ্যেই **`public/_redirects`** এবং **`functions/api/[[path]].ts`** Proxy Function রেডি করা আছে।

### ধাপ ১: ব্যাকএন্ড যেকোনো Node.js ক্লাউডে হোস্ট করুন
- আপনার Node.js ব্যাকএন্ডের লাইভ URL নিন (যেমন: `https://api.yourcompany.com` বা Render/Railway URL)।

### ধাপ ২: Cloudflare Pages-এ Frontend ডিপ্লয় করুন (GitHub বা CLI দিয়ে)
**পদ্ধতি A — Cloudflare Dashboard (GitHub Auto-Deploy):**
1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**।
2. আপনার GitHub Repository সিলেক্ট করুন।
3. Build Settings দিন:
   - **Build command:** `npm run build`
   - **Build output directory:** `dist`
4. **Settings → Environment Variables**-এ নিচের ভেরিয়েবলটি যুক্ত করুন:
   - Variable name: `BACKEND_API_URL`
   - Value: `https://api.yourcompany.com` *(শেষে `/` দেবেন না)*
5. **Save and Deploy** ক্লিক করুন।

**পদ্ধতি B — CLI দিয়ে ডেমো ডিপ্লয়:**
```bash
npm run build
npx wrangler pages deploy dist --project-name=erp-system-pages --config=deploy/cloudflare-pages/wrangler.pages.toml
```
এরপর Pages ড্যাশবোর্ডে `BACKEND_API_URL` সেট করলেই `/api/*` রিকোয়েস্ট স্বয়ংক্রিয়ভাবে আপনার ক্লাউড ব্যাকএন্ডে রাউট হবে।

---

## গুরুত্বপূর্ণ সিকিউরিটি ও মেইনটেন্যান্স চেকলিস্ট
- **Super Admin লক:** প্রথমবার `/login` থেকে Super Admin তৈরি হলে পাবলিক রেজিস্ট্রেশন স্বয়ংক্রিয়ভাবে বন্ধ হয়ে যায়।
- **Strict Module Isolation (RBAC):** এক মডিউলের ইউজার (Operator / Reporter / Viewer / Module Admin) কখনোই অন্য মডিউলের ডেটা দেখতে বা এক্সপোর্ট করতে পারবে না — শুধুমাত্র Super Admin সব মডিউল কন্ট্রোল করতে পারবেন।
- **নিয়মিত Microsoft Access ব্যাকআপ:** প্রতি সপ্তাহে **Host & Cloud Admin → MS Access Backup (Module Filter)** থেকে `.xml` বা `.accdb` ব্যাকআপ ডাউনলোড করে Google Drive বা ফ্যাক্টরি স্টোরেজে সংরক্ষণ করুন।
- **সমস্যা হলে (Troubleshooting):**
  - `503 DB not configured` (Option 1): `wrangler.toml`-এ সঠিক `database_id` বসানো হয়েছে কিনা যাচাই করুন এবং পুনরায় `npx wrangler deploy` রান করুন।
  - `503 BACKEND_API_URL not configured` (Option 3): Cloudflare Pages → Environment Variables-এ `BACKEND_API_URL` যুক্ত করে রিডিপ্লয় করুন।
  - `401 Unauthorized`: `JWT_SECRET` সেট করার পর ব্রাউজারে পুনরায় লগইন করুন।
