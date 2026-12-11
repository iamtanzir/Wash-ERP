# ERP System — Module & Feature Registry (Latest State Only)

> **Maintenance Rule:** This file is the **single source of truth** for every module, route, feature, and UI design in the ERP System.  
> Whenever any module's design, layout, route, or functionality is changed, **overwrite that module's section with its latest state only** (do not append historical changelogs).
>
> **Last Updated:** 2026-12-02

---

## 1. Core System Rules & Global Architecture

- **Module Isolation & RBAC:** Users are strictly scoped to their assigned Business Unit(s) and role permissions (`Super Admin`, `Module Admin`, `Wash MD`, `Wash Manager`, `Operator`, `Reporter`, `Viewer`).
- **Sidebar & Navigation Design:**
  - `visualViewport`-synchronized `.erp-app-shell` (`--erp-vv-top` / `--erp-vv-height`, `interactive-widget=resizes-content`, locked outer document scroll, native CSS `.erp-top-header` / `.erp-sidebar-brand` / `.erp-bottom-footer` safe-area spacing, keyboard blur on login, and automatic scroll-to-top on route change) so mobile Chrome never clips or delays positioning of the top header.
  - Single **Log out** button pinned at the bottom of the left sidebar (no duplicate top-bar logout button).
  - **Order Booking** is placed only in **Super Admin Overview** and **Core Modules** (not repeated across Textile, Garments, Print & Emb, Wash, Logistics, or Shared units).
  - **RowZero Studio** is consolidated directly inside **Report Register** (no separate sidebar link; legacy `/rowzero-studio` redirects to `/report-register?view=rowzero`).
  - **Sia Free DB (50GB)** is consolidated strictly inside the **Admin** panel (`/admin` -> Sia Backup tab; no separate sidebar link).
- **Visual Style:** Unified flat, high-contrast industrial visual system across Light Mode and Super AMOLED Dark Mode (`html.dark-mode`) using semantic Tailwind tokens (`slate`, `blue`, `emerald`, `amber`, `rose`, `indigo`) and `lucide-react` icons; zero decorative gradients, zero mismatched legacy Excel hex fills, and zero sparkle emojis or `Sparkles` icons anywhere in the UI.
- **Data Integrity Rules:**
  - **First Recv & Last Delivery:** Production/wash logs always preserve the first receive date and latest delivery timestamp.
  - **Next Plan Archive Rule:** Clearing/closing a plan archives records into **All Buyer Data Bank** (`/data-bank`) instead of permanently deleting data.

---

## 2. Cross-Unit Master Workspaces

### 2.1 Order Booking (`/order-booking`)
- **Access:** Super Admin Overview & Core Modules (`core-sales` external link).
- **Purpose:** End-to-end merchandising order intake, buyer/style combo breakdown, fabric/trims booking, and traceable production stage tracking across units.

### 2.2 Master Plan & TNA (`/proactive-plan`)
- **Unit Scoping:** Supports `?unit=all|textile|garments|print-emb|wash|logistics`.
- **Purpose:** 30/31-day Time & Action (TNA) calendar, machine/line capacity allocation, live order flow, and shipment follow-up alerts.

### 2.3 Report Register + Integrated RowZero Studio (`/report-register`)
- **Workspace Modes (URL-Synced):**
  - **Standard Register (`/report-register`):** Two-pane directory with **12 Factory Reports** grouped into 4 categories:
    1. *Fabric:* `1.1 Fabric Receive`, `1.2 Dyeing (Greige / Dyed)`
    2. *Production:* `2.1 Cutting`, `2.2 Print & Embroidery`, `2.3 Wash (Recv / Deliv / Bal)`, `2.4 Input`, `2.5 Sewing (Unit / Floor / Line / Buyer / Daily Logs + NPT · HP · EOD)`, `2.6 Poly & Finishing`
    3. *Subcontract & Reverse:* `3.1 Subcontract Vendor Ledger`, `3.2 Reverse Flow & Rework`
    4. *Logistic:* `4.1 Carton & Packing`, `4.2 Shipment`
  - **RowZero Studio (`/report-register?view=rowzero`):** Rendered via the dedicated `ReportRegisterRowZeroEmbed` wrapper directly below the Report Register filter bar (Date Range, Buyer/Order Ref, and Unit/Vendor filters live-sync into the workbook). Every report also has a 1-click **Analyze in RowZero** button. Supports two seamless modes:
    - *Built-In RowZero Studio (Live Synced):* Instant zero-login multi-sheet workbook synced with all 12 filtered Report Register tables.
    - *RowZero Cloud Workbook (iFrame):* Secure HTTPS `rowzero.com` iframe wrapper (sandboxed, domain-validated, URL persisted locally) with height toggle, reload, open-tab fallback, and 1-click `Copy TSV` / `.parquet` / `.csv` / `.xlsx` push from the active report.
- **RowZero Free ($0) Capabilities Included:**
  - **Multi-Sheet Workbook Tabs:** Open and switch across multiple Report Register sheets, live ERP tables, imported files, or API datasets side-by-side in one workbook.
  - **Virtualized High-Speed Grid:** Handles 50,000+ rows smoothly (`50k Row Test` built-in), with Drag-and-Drop file import (`.xlsx`, `.csv`, `.tsv`, `.txt`, `.parquet`, `.jsonl`, `.json`), **Freeze 1st Col**, **Heat Highlight** (conditional formatting for negative/top-quartile values), **Per-Column Filter**, **Computed Columns**, **Copy TSV**, and **Cell-Click Status Bar** (`UNIQUE`, `SUM`, `AVG`, `MIN`, `MAX`).
  - **62+ Excel, RMG & Tools BD Formula Engine:** Includes `SUM`, `AVERAGE`, `MEDIAN`, `PERCENTILE`, `UNIQUE`, `RANK`, `CEILING`, `FLOOR`, `XLOOKUP`, `VLOOKUP`, `IF`, `IFS`, `SWITCH`, `AND`, `OR`, `NOT`, `ISBLANK`, `ISNUMBER`, `SUMIF`, `SUMIFS`, `COUNTIF`, `COUNTIFS`, `AVERAGEIF`, `AVERAGEIFS`, `LEFT`, `RIGHT`, `MID`, `SUBSTITUTE`, `PROPER`, `TEXTJOIN`, `FIND`, `SEARCH`, `TODAY`, `NOW`, `YEAR`, `MONTH`, `DAY`, `DATEDIF`, RMG formulas (`EFF`, `DHU`, `CMT`, `CHEM`, `KNITCONS`, `BDOT`, `BDWAGE`, `MARGIN`, `FOB`), and 12 Tools BD textile formulas (`NE_TO_TEX`, `TEX_TO_NE`, `NE_TO_DENIER`, `NE_TO_NM`, `KNIT_DOZ`, `WOVEN_DOZ`, `THREAD_CONS`, `DYE_DOSE`, `FOUR_POINT`, `SHRINKAGE`, `SPIRALITY`, `CARTON_CBM`).
  - **Reactive Pivot Tables & Multi-Type Charts:** Compact / Tabular / Data-Table modes, **% of Total** share column, **5 synchronized chart types** (`Bar`, `Stacked Bar`, `Line`, `Area`, `Pie`), and 1-click **Export Pivot (CSV / XLSX)**.
  - **Connectors & Direct ERP Sync:** Live 12 Report Register datasets, RBAC-scoped ERP database tables, RowZero Workbook API / Public HTTPS CSV·JSON·JSONL feeds, RMG industrial presets, `.parquet`/`.jsonl`/`.csv`/`.xlsx` export, and **Commit Directly to ERP** modal.

### 2.4 ERP Tools & Garment Engineering Suite (`/erp-tools`)
- **Features:** **Tools BD — Complete Textile & RMG Engineering Suite** (Yarn Count `Ne↔Tex↔Denier↔Nm` converter + BD fabric-count guide, Knit CM/Inch & Woven Garment Consumption, Sewing Thread ratio & Chainstitch `C=4+2ts` cone planner, Reactive Dyeing batch recipe & Denim wet/dry wash matrix, 4-Point Inspection grader, Shrinkage/Spirality lab, Export Carton CBM & `20GP/40GP/40HC` container planner, 6-Sector Process Flow SOPs from Spinning to LC Export, and RowZero-ready Master Formula Sheet), plus SAM/SMV & 31-Operation Line Balancing Calculator, ISO 2859-1 AQL & DHU Inspectors, Marker Efficiency / Fabric Consumption / FOB Cost Sheet (.xlsx export), CoffeeScript Live Formula Studio, Factory ROI & ERP Comparison Matrix, Bangladesh 2026 RMG & MES Benchmarks, 126-article Engineering Guides Archive, and quick link to **Report Register & RowZero Studio**.

### 2.5 Draw.io Module Dashboard Diagram & Design-Driven Capacity Studio (`/diagram-studio`, `/diagram-studio/:unitKey`)
- **Access & Scope:** Available across all 7 ERP Business Units (`core`, `textile`, `garments`, `print-emb`, `wash`, `logistics`, `shared`) both as a dedicated full-screen workspace and embedded directly inside every Business Unit Workbench (`/erp-suite/:unitKey`). Strictly RBAC-scoped per module on both frontend and Express APIs (`/api/diagrams/*`).
- **Draw.io-Compatible Interactive Canvas:** Draggable industrial stencil blocks (Warehouse, Cutting, Input KANBAN, Sewing Line, In-Line QC, End-Line QC, IoT Device, Floor Manager, ERP Server, Dashboard, QMS, Knitting, Dyeing, Stenter, Print Carousel, Embroidery, Wash Drum, Dryer, Packing, Export Gate), orthogonal solid/dashed/bidirectional connectors, snap-to-grid, zoom, undo stack, SVG export, and native `.drawio` (mxGraph XML) export & safe `DOMParser` import compatible with `draw.io` and `drawio-desktop`.
- **Design-Driven Capacity Engine:** Editing stations, machine/line counts, hourly capacities, shift hours, efficiencies, manpower, or Buyer Rates recalculates per-section throughput, serial bottleneck vs. parallel additive effective daily/monthly capacity (26 working days), balance efficiency, and monthly Buyer Revenue potential on both client and server (`module_diagram_blueprints`), broadcasting live updates (`erp:diagram-capacity-updated`) across the ERP.

### 2.6 Universal Cross-Module Buyer Budget & Revenue P&L Bar
- **Coverage:** Active across **all 7 ERP Business Units** (no longer Wash-only), rendered in every Business Unit Workbench (`/erp-suite/:unitKey`), Garments Shop-Floor MES (`/mes`), Diagram & Capacity Studio (`/diagram-studio/:unitKey`), and as a consolidated **Enterprise All-Module Rollup** on `/erp-suite`.
- **Capabilities:** Tracks Buyer Budget Allocated, Actual Earned Revenue, Operating Costs (Direct Material/Chem, Utility/ETP, Manpower/OH), Net Profit & Margin %, Budget Variance, and **Live Diagram Capacity Revenue Ceiling** in `USD $` or `BDT ৳` with Recharts `ComposedChart`, P&L Table, Cost Structure view, CSV export, inline Buyer Budget & Rate editor persisted via `/api/module-revenue/:unitKey` (`module_revenue_budgets`), and 1-click **Sync Volume from Diagram Capacity**.

---

## 3. Seven Business Units & 33 Sub-Modules (`/erp-suite/:unitKey`)

### Unit 1: Core Modules (`/erp-suite/core`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `core-auth` | User & Role Management | RBAC policies, unit access scopes, super-user provisioning | Link -> `/admin` |
| `core-master-data` | Company, Branch & Master Data | Company/Branch registry, unified Item, Supplier & Customer master | — |
| `core-hr` | HR Management | Employee master, BGMEA worker grades, leave & compliance | — |
| `core-attendance` | Attendance & Payroll | Live HRD Attendance & Net-OT Engine (08:00–17:00 = 8h Duty + 1h Lunch, 08:10 Grace, configurable Late-to-OT deduction from 08:00 or after grace, Regular OT ≤2h Sec 102 vs Extra OT 19:00–20:00 split, exact/15m/30m OT rounding, Sec 108 `(Basic ÷ 208) × 2` + Tiffin calculator, ZKTeco bulk paste, CSV export, and 1-click ERP Ledger batch posting) | `Sync Payroll -> Finance` |
| `core-finance` | Accounts & Finance | General ledger, factory overhead absorption, LC proceeds & Cost Sync | `Cost Sync -> Costing Engine` |
| `core-inventory` | Inventory — Central | Central store ledger synced with Yarn, Fabric & Finished Goods | `Stock Sync -> Yarn Store`, `Stock Sync -> Fabric Store` |
| `core-general-store` | General Store | Machine spare parts, needles, sewing oil, utilities & floor requisitions | `Reorder -> Procurement PO` |
| `core-purchase` | Purchase & Procurement | Supplier POs for yarn, greige, dyes, chemicals, trims & spares | — |
| `core-crm` | Customer Relation (CRM) | Buyer/buying-house accounts, inquiry costing pipeline, samples & claims | `Convert -> Sales Order` |
| `core-sales` | Sales & Order Management | Buyer export contracts, style allocations & master orders | Link -> `/order-booking` |

### Unit 2: Textile Unit (`/erp-suite/textile`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `textile-yarn-store` | Yarn Store | Lot-wise cotton/poly yarn stock ledger synced with Central Store | — |
| `textile-knitting` | Knitting / Weaving | Circular/flat-bed machine runs, GSM control, greige roll logs | — |
| `textile-dyeing` | Dyeing | Jet/winch dye batches, lab-dip approvals, Delta-E shade checks | — |
| `textile-inspection` | Fabric Inspection | 4-point defect scoring, GSM verification, shrinkage lab sign-off | — |
| `textile-fabric-store` | Fabric Store | Finished fabric racks synced with Central Store; cutting roll issues | `Fabric Issue -> Cutting Section`, Link -> `/cpl-report` |
| `textile-finishing` | Finishing Section | Stenter, compacting, peach/brush & shrinkage stabilization | — |
- **Dedicated Page:** `/cpl-report` — CPL Fabric Status & Calculation Report.

### Unit 3: Garments Unit (`/erp-suite/garments`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `garments-accessories` | Accessories & Trims Store | PO-wise zippers, buttons, labels, thread, polybags & export cartons | `Issue Trims -> Sewing Line`, `Issue Packing -> Finishing` |
| `garments-cutting` | Cutting Section | Fabric intake, CAD marker efficiency, laying & QR cut bundles | Link -> `/mes/cut` |
| `garments-sewing` | Sewing / Production Line | Machine IoT hourly output, NPT loss tracking, SMV balancing & operator skills | `Semi-Finished -> Print & Emb`, Link -> `/mes/inline` |
| `garments-qc` | Inline & Endline QC | Tablet Pass/Alter/Reject counters, interactive Front/Back SVG defect heatmap, DHU % & traffic-light monitoring | `QC Pass -> Finishing & Packing`, Link -> `/mes/endline` |
| `garments-finishing` | Finishing & Packing | Ironing, poly, carton packing & Cut-to-Pack reconciliation preserving First Recv & Last Delivery | `Finished Goods -> Logistics & Export`, Link -> `/mes/finishing` |
| `garments-costing` | Costing Engine | Style FOB/CM costing synced live with Finance overhead | Link -> `/erp-tools` |
- **Dedicated Pages:**
  - `/mes` & `/mes/:section` (**Shop-Floor MES — Garments Production Execution Suite**): 9 deep-linked operational workspaces backed by 12 normalized `mes_*` DB collections and 16 RBAC-protected `/api/mes/*` REST endpoints — `portal` (Floor KPI & Line Overview), `cut` (Cut Plan & QR Bundle Generator), `input` (KANBAN Pull Requisition, Approval & WIP Control), `inline` (Machine IoT Telemetry, Hourly Output & NPT Root-Cause Analysis), `balancing` (Auto Line Balancing & Bottleneck Simulator), `skills` (Operator Multi-Machine Skill Matrix), `endline` (Tablet End-Line QC + SVG Garment Defect Heatmap + Smart Traffic Light), `maintenance` (Andon Maintenance Calling Queue & SLA Resolution), and `finishing` (Finishing & Cut-to-Pack Variance Reconciliation).
  - `/mes/andon-tv` (**Floor Andon TV**): Full-screen dark factory wallboard displaying live line targets, hourly efficiency, DHU %, active maintenance Andon alerts, and 15-second auto-sync.
  - `/daily-update` (Garments R&D Daily Log), `/iot-tracking` (Critical Path & IoT Tracking).

### Unit 4: Print & Emb Unit (`/erp-suite/print-emb`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `print-cad` | Print Design & CAD | Color separations, screen mesh prep & buyer strike-offs | — |
| `print-screen-digital` | Screen / Digital Print | Auto oval/carousel print runs & curing | `Printed Body -> Wash Batch` |
| `print-embroidery` | Embroidery Machine | Multi-head Tajima/Barudan stitch counts, thread logs & efficiency | — |
| `print-qc` | QC & Rejection | Rub/crocking fastness, cure checks & rework tracking | — |

### Unit 5: Wash Unit (`/erp-suite/wash`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `wash-recipe` | Wash Recipe | Enzyme, stone, acid, bleach & softener formulas with liquor ratios | Link -> `/wash-mc-plan` |
| `wash-batch` | Wash Batch Process | Receives Printed Body & sewn lots; Shift A/B/C batch processing | `Washed -> Finishing & Packing`, Link -> `/shift-production` |
| `wash-chemical-store` | Chemical Store | ZDHC-compliant chemical stock, drum issues & ETP dosage safety | — |
| `wash-qc` | Wash QC | Before/After wash shade continuity, handfeel & rejection checks | Link -> `/wash-rejection` |
- **Dedicated Wash Operations Pages:**
  - `/wash-dashboard` — Live Wash KPIs, charts & order overview
  - `/wash-floor-live` — Full-screen Factory TV live floor monitor
  - `/new-plan` — Next ERP Plan (imports new plans & archives old ones to Data Bank)
  - `/wash-mc-plan` — Wet Process Washing Machine Load Plan & recipes
  - `/shift-production` — 3-Shift (A/B/C) machine production & downtime log
  - `/wash-rejection` — Before & After wash rejection DB & size-wise breakdown
  - `/hm-tod` — Working Matrix (TOD) & Garment Wash Risk Analysis
  - `/close-order` — Close & archive completed wash orders
  - `/data-bank` — All Buyer Data Bank permanent historical archive

### Unit 6: Logistics & Export (`/erp-suite/logistics`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `logistics-commercial-lc` | Commercial & LC Management | Master Export LC, Back-to-Back (BTB) LC, UD/UP, EXP Form, PI & Realization | `Release LC -> Shipment`, `LC Proceeds -> Finance` |
| `logistics-export` | Shipment & Container Dispatch | Finished Goods intake, Packing Lists, Ex-Factory, BL/AWB, Customs & FCL | Link -> `/data-bank` |

### Unit 7: Shared Engine (`/erp-suite/shared`)
| Sub-Module Key | Label | Primary Function & Design | Handoffs / External Link |
|---|---|---|---|
| `shared-workflow` | Workflow Engine | Cross-unit approval queue for Fabric Issues, POs & Export Dispatches | — |
| `shared-audit` | Notification & Audit Log | Chronological event trail of every Stock Sync, Cost Sync & Handoff | — |
| `shared-reports` | Report Engine | Consolidated multi-unit KPI rollup & CSV export | — |

---

## 4. Super Admin, Governance & Disaster Recovery

- **ERP System Architecture Overview (`/erp-suite`):** Interactive visual map of all 7 units & 33 sub-modules with live KPIs, backup trigger, and sync controls.
- **Admin & Database Panel (`/admin`):** System-wide user/role management, database inspection, JSON backup/restore, host controls, and the integrated **Sia Free DB Vault (50GB)** tab (decentralized S3-compatible Sia Storage multi-company encrypted backup & disaster recovery — accessible directly inside Admin without a separate sidebar link).
- **Module Users (`/module-users`):** Module-Admin & Super-Admin scoped user creation (`Operator`, `Reporter`, `Viewer`, `Module Admin`).
- **Dynamic Routing Studio (`/dynamic-routing`):** Custom cross-unit routing rules and process sequence studio.
- **ERP Flow Architecture (`/flow-architecture`):** End-to-end visual flow & sequence diagrams.
- **Open-Source ERP Hub (`/open-erp`):** External ERP bridge and connector hub.
