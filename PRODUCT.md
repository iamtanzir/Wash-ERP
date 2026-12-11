# Product

<!-- impeccable:product-schema 1 -->

> Provenance: Created 2026-12-11 from repository evidence only (`README.md`,
> `docs/ERP_MODULE_REGISTRY.md`, `index.html`, `package.json`, `src/index.css`),
> per the global Impeccable design rule. Facts inferred from that evidence are
> labeled **(inferred)**. No visual, palette, or typography content belongs in
> this file — the incumbent visual system is recorded in `DESIGN.md`.

## Platform

web

## Users

- **Super Admin / owner** — full governance: user and role management, host and
  cloud database control, Dynamic Routing Studio, ERP Hub. (README role table;
  registry §1.)
- **System Admin** — operations and user management, but cannot create, modify,
  or delete the Super User or Admins. (README role table.)
- **Module Admin / module-scoped users** — strictly scoped to their assigned
  Business Unit(s); they never see other modules. (Registry §1; `AGENTS.md`.)
- **Wash MD and Wash Manager** — daily wash operations plus the only roles
  allowed to see Wash Revenue & Profit/Loss financial metrics. (README P&L
  section.)
- **Editor, Data Entry Operator, Reporter, Viewer** — floor and office data
  entry, editing, reporting, and read-only dashboards, without financial P&L
  access. (README role table.)
- Primary situation **(inferred)**: factory office staff and plant-floor teams
  in Bangladesh garment operations working from office PCs, shop-floor
  displays (full-screen Wash Floor Live TV), and phones/browsers.

## Product Purpose

An all-in-one Industrial Garment ERP covering Core modules, Textile, Garments,
Print & Emb, Wash, and Logistics & Export, with real-time Stock Sync and Cost
Sync between units (`index.html` description; registry §2–§3). It exists so a
factory can track orders, fabric (CPL), production, washing, QC, and export in
one system instead of disconnected sheets and registers.

Success means **(inferred from the codified business rules)**: production and
wash records stay trustworthy — the first receive and the latest delivery of a
lot are never lost or overwritten, closing a plan archives history instead of
deleting it, and financial figures are visible only to the roles entitled to
them.

## Positioning

A high-performance, self-hostable ERP for sewing garment plants, washing
plants, industrial dyeing, fabric tracking (CPL), and buyer order analytics,
explicitly designed around a **free-lifetime architecture**: local PC /
self-hosted deployment first, with optional free-tier cloud (Oracle Always
Free, Cloudflare Tunnel, Google Drive backup via rclone) and no required
monthly hosting cost. (README header and cost breakdown — product-stated
positioning, not independently audited pricing.)

Its mechanism a neighboring generic ERP would not truthfully copy **(inferred)**:
unit-isolated RBAC over seven business units plus a Dynamic Routing Engine
that resolves conditional production sequences (13 route cases: Pre-Wash vs
Post-Wash, Print/Emb/Wash skip rules) into ordered `route_steps`.

## Operating Context

- **Units and flow:** Core/Shared → Textile (Yarn Store → Knitting/Weaving →
  Dyeing → Fabric Inspection → Fabric Store → Finishing) → Garments (Cutting →
  Sewing → Inline/Endline QC → Finishing & Packing) → Print & Emb → Wash →
  Logistics & Export, with Stock Sync and Cost Sync handoffs. (Registry §3;
  `src/erp-root/ArchitectureMap.tsx`.)
- **Shifts:** A/B/C shift production, attendance, and wash batch processing.
  (Registry §3; README.)
- **Environments:** factory local PC/LAN (works offline on local SQLite),
  optional 24/7 cloud VM, and full-screen factory TV monitoring (`/wash-floor-live`).
  (README Options 1–2; registry §3 Unit 5.)
- **Working language:** mixed Bangla and English across guides and product
  copy. (README Bangla setup guides; registry.)

## Capabilities and Constraints

- **RBAC unit isolation:** users see only their assigned module(s); Super Admin
  gets the all-module overview. Financial metrics (Revenue, Cost/Pcs, P&L) are
  gated to Wash MD / Wash Manager only. (README; registry §1.)
- **First Recv & Last Delivery preservation:** the first receive record and the
  latest delivery timestamp of production/wash logs must never be deleted or
  overwritten. (`AGENTS.md`; registry §1; README business rules.)
- **Next Plan archive rule:** closing/clearing a plan archives records into the
  All Buyer Data Bank (`/data-bank`) instead of permanently deleting them.
  (`AGENTS.md`; registry §1.)
- **No hardcoded credentials:** first Super User is created interactively on
  first run (or headless via `SUPER_ADMIN_USERNAME` / `SUPER_ADMIN_PASSWORD`
  env vars), then the setup locks permanently. (README first-time setup;
  `.env.example`.)
- **Database modes:** local SQLite out of the box (`DATABASE_MODE=sqlite`, no
  external keys required); optional Turso, PolarDB, PocketBase, Firebase,
  Supabase, and Parquet modes. (`.env.example`; README multi-database section.)
- **Dynamic Routing Engine:** Super Admin only; conditional route cases resolve
  PO attributes (`print_type`, `emb_type`, `wash_type`, sequence mode, job
  work) into ordered steps with auto-skip rules. (`src/pages/DynamicRoutingStudio.tsx`;
  `src/server/dynamicRoutingEngine.ts`; `/flow-architecture`.)
- **Registry maintenance rule:** `docs/ERP_MODULE_REGISTRY.md` is the single
  source of truth — any module design/route/feature change overwrites that
  module's section with only its latest state and updates `Last Updated`.
  (`AGENTS.md`; registry header.)

## Brand Commitments

- Product name: **ERP SYSTEM — Industrial All-in-One ERP** (`index.html` title);
  also presented as “Industrial Garment ERP System (All-in-One)” in the README.
- Owner/developer attribution: Tanzir Ahmed (README copyright/support sections).
- Confirmed voice **(inferred)**: direct, operational, Bangla+English mixed
  for Bangladeshi factory teams; numbers and statuses are foregrounded.

## Evidence on Hand

- `README.md` — modules, free-setup architectures, P&L rules, roles, setup.
- `docs/ERP_MODULE_REGISTRY.md` — single source of truth for modules, routes,
  and UI design rules (last updated 2026-11-26 at time of writing).
- `index.html` — product name, description, theme color, fonts.
- `.env.example` — zero-setup local SQLite configuration.
- `src/index.css`, `src/components/Layout.tsx` — incumbent visual evidence
  (recorded in `DESIGN.md`, not here).
- Absences not to fabricate: no established accessibility standard or target
  WCAG level is recorded in the inspected docs; no pricing, testimonial, or
  benchmark claims beyond the README's own free-tier positioning.

## Product Principles

1. **Never lose the first receive or the last delivery.** Lot history is
   append-and-preserve; corrections must not erase the opening receipt or the
   final delivery record.
2. **Archive, never delete.** Closing a plan moves history to the Buyer Data
   Bank; data loss is a product failure, not a cleanup strategy.
3. **Least-privilege, unit-isolated access.** Every screen and metric is
   scoped to the user's role and assigned unit(s); finance stays gated.
4. **Local-first operability.** The factory PC/LAN must keep working offline
   on local storage; cloud sync is an enhancement, never a requirement.
5. **One source of truth.** The module registry and this file are updated
   whenever product truth changes; stale docs are treated as bugs.
   (**inferred** as a stated product principle from the registry maintenance rule.)

## Accessibility & Inclusion

No accessibility standard or user-need commitment is established in the
inspected product docs. Open decision: record a target (e.g. WCAG level)
before the next audit pass rather than inventing one here. Incumbent code
signals (focus-visible outlines, `prefers-reduced-motion`, safe-area handling)
are recorded in `DESIGN.md`.
