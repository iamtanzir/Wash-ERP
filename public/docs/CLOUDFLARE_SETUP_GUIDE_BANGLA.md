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

### ধাপ ৪: সিকিউরিটি সিক্রেট (`JWT_SECRET`) সেট করুন
```bash
npx wrangler secret put JWT_SECRET
```
টার্মিনাল প্রম্পট করলে কমপক্ষে ৩২ অক্ষরের একটি গোপন পাসফ্রেজ পেস্ট করে `Enter` চাপুন।

### ধাপ ৫: প্রজেক্ট বিল্ড ও Cloudflare Workers-এ ডিপ্লয় করুন
```bash
npm run build
npx wrangler deploy
```
কয়েক সেকেন্ডের মধ্যে আপনার লাইভ ইউআরএল তৈরি হয়ে যাবে:
`https://erp-system.<your-subdomain>.workers.dev`

### ধাপ ৬: প্রথমবার Super Admin অ্যাকাউন্ট তৈরি করুন
1. আপনার লাইভ ইউআরএল ওপেন করে `/login` পেজে যান।
2. স্ক্রিনে **First-Time Super User Setup** ফর্ম আসবে।
3. আপনার মাস্টার Super Admin ID ও পাসওয়ার্ড দিয়ে সাবমিট করুন — এরপর সেটআপ স্থায়ীভাবে লক হয়ে যাবে।

### কাস্টম ডোমেইন যুক্ত করা (যেমন: `erp.yourcompany.com`)
- Cloudflare Dashboard → **Workers & Pages** → `erp-system` → **Settings → Domains & Routes** → **Add Custom Domain** → `erp.yourcompany.com` লিখে সেভ করুন।

### গ্লোবাল স্পিডের জন্য D1 Read Replication (Sessions API — বিল্ট-ইন!)
- `env.DB.withSession(bookmark)` + `x-d1-bookmark` (Header + `HttpOnly` Cookie) ইতিমধ্যেই কনফিগার করা আছে।
- চালু করতে: Cloudflare Dashboard → **Workers & Pages → D1 → `erp-system-d1` → Settings → Read Replication → Enable** ক্লিক করুন।

### D1 ডাটাবেজ ব্যাকআপ কমান্ড
```bash
npx wrangler d1 export erp-system-d1 --remote --output=erp_d1_backup.sql
```

---

# Option 2 (১-ক্লিক ডিপ্লয়মেন্ট): Cloudflare Tunnel + ফ্যাক্টরি PC / Oracle Free VPS

## ২(ক). ফ্যাক্টরি PC (Windows) — ১-ক্লিক ডিপ্লয়মেন্ট
```powershell
powershell -ExecutionPolicy Bypass -File .\deploy\cloudflare-tunnel\deploy-windows-1click.ps1
```
স্থায়ী কাস্টম ডোমেইনের জন্য Cloudflare Zero Trust থেকে Tunnel Token নিয়ে রান করুন:
```powershell
$env:CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে"
powershell -ExecutionPolicy Bypass -File .\deploy\cloudflare-tunnel\deploy-windows-1click.ps1
```

## ২(খ). Oracle Cloud Always-Free Ubuntu VPS — ১-ক্লিক ২৪/৭ ডিপ্লয়মেন্ট
```bash
chmod +x deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
CLOUDFLARE_TUNNEL_TOKEN="আপনার_টোকেন_এখানে" ./deploy/cloudflare-tunnel/deploy-oracle-ubuntu-1click.sh
```

---

# Option 3 (Demo / Split Architecture): Cloudflare Pages + Cloud Backend

1. Cloudflare Dashboard → **Workers & Pages → Create → Pages → Connect to Git**।
2. **Build command:** `npm run build` | **Build output directory:** `dist`
3. **Environment Variables**-এ যুক্ত করুন:
   - `BACKEND_API_URL` = `https://api.yourcompany.com`
4. অথবা CLI দিয়ে ডেমো ডিপ্লয় করুন:
   ```bash
   npm run build
   npx wrangler pages deploy dist --project-name=erp-system-pages --config=deploy/cloudflare-pages/wrangler.pages.toml
   ```
