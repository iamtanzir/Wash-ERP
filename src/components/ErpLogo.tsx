import { useId } from "react";
import { cn } from "../lib/utils";

interface ErpLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-9 h-9",
  md: "w-11 h-11",
  lg: "w-20 h-20",
};

/**
 * ERP SYSTEM — Precision Figma-Crafted Geometric Vector Brand Mark
 * Modular 3-tier chamfered "E" prism + Emerald real-time sync nexus node
 * representing unified Core, Textile, Garments, Print & Emb, Wash, and Logistics.
 */
export default function ErpLogo({ size = "md", className }: ErpLogoProps) {
  const uid = useId().replace(/:/g, "");
  const bgId = `erp-bg-${uid}`;
  const sheenId = `erp-sheen-${uid}`;
  const rimId = `erp-rim-${uid}`;
  const spineId = `erp-spine-${uid}`;
  const topBarId = `erp-top-${uid}`;
  const midBarId = `erp-mid-${uid}`;
  const botBarId = `erp-bot-${uid}`;
  const nexusId = `erp-nexus-${uid}`;

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 select-none",
        SIZE_MAP[size],
        className
      )}
    >
      <svg
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="ERP SYSTEM Logo"
        className="w-full h-full drop-shadow-[0_6px_16px_rgba(37,99,235,0.28)]"
      >
        <defs>
          <linearGradient id={bgId} x1="6" y1="4" x2="58" y2="62" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#131C31" />
            <stop offset="52%" stopColor="#0A0F1D" />
            <stop offset="100%" stopColor="#050811" />
          </linearGradient>

          <radialGradient id={sheenId} cx="0" cy="0" r="1" gradientUnits="userSpaceOnUse" gradientTransform="translate(18 12) rotate(48) scale(46)">
            <stop offset="0%" stopColor="#38BDF8" stopOpacity="0.22" />
            <stop offset="55%" stopColor="#2563EB" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#050811" stopOpacity="0" />
          </radialGradient>

          <linearGradient id={rimId} x1="8" y1="4" x2="56" y2="60" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#7DD3FC" stopOpacity="0.65" />
            <stop offset="45%" stopColor="#334155" stopOpacity="0.35" />
            <stop offset="100%" stopColor="#38BDF8" stopOpacity="0.45" />
          </linearGradient>

          <linearGradient id={spineId} x1="17" y1="14" x2="25" y2="50" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#CBD5E1" />
          </linearGradient>

          <linearGradient id={topBarId} x1="27" y1="13" x2="48" y2="22" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#38BDF8" />
            <stop offset="100%" stopColor="#2563EB" />
          </linearGradient>

          <linearGradient id={midBarId} x1="27" y1="28" x2="43" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" />
            <stop offset="100%" stopColor="#BAE6FD" />
          </linearGradient>

          <linearGradient id={botBarId} x1="27" y1="42" x2="48" y2="51" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" />
            <stop offset="100%" stopColor="#6366F1" />
          </linearGradient>

          <linearGradient id={nexusId} x1="41" y1="28" x2="50" y2="36" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#34D399" />
            <stop offset="100%" stopColor="#059669" />
          </linearGradient>
        </defs>

        {/* Precision Squircle Container */}
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${bgId})`} />
        <rect x="2" y="2" width="60" height="60" rx="16" fill={`url(#${sheenId})`} />
        <rect x="2.65" y="2.65" width="58.7" height="58.7" rx="15.35" stroke={`url(#${rimId})`} strokeWidth="1.3" />

        {/* Subtle Architectural Grid Guides */}
        <path d="M25.75 9V55" stroke="#94A3B8" strokeOpacity="0.1" strokeWidth="0.75" />
        <path d="M12 32H52" stroke="#94A3B8" strokeOpacity="0.08" strokeWidth="0.75" />

        {/* Left Architectural Backbone Spine */}
        <path
          d="M16.5 18.2L24.2 13.5V50.5L16.5 45.8V18.2Z"
          fill={`url(#${spineId})`}
        />
        <path
          d="M16.5 18.2L24.2 13.5V15.3L16.5 20V18.2Z"
          fill="#FFFFFF"
          fillOpacity="0.85"
        />

        {/* Top Modular Tier — Core & Architecture */}
        <path
          d="M27.2 13.5H47.6L43.6 21.3H27.2V13.5Z"
          fill={`url(#${topBarId})`}
        />
        <path
          d="M27.2 13.5H47.6L46.8 15H27.2V13.5Z"
          fill="#FFFFFF"
          fillOpacity="0.35"
        />

        {/* Center Modular Tier — Unified Operations Bridge */}
        <path
          d="M27.2 28.1H41.8L38.3 35.9H27.2V28.1Z"
          fill={`url(#${midBarId})`}
        />

        {/* Real-Time Sync Nexus Diamond Node */}
        <path
          d="M45.6 27.9L49.9 32L45.6 36.1L41.3 32L45.6 27.9Z"
          fill={`url(#${nexusId})`}
        />
        <path
          d="M45.6 29.5L48.1 32L45.6 34.5L43.1 32L45.6 29.5Z"
          fill="#ECFDF5"
          fillOpacity="0.4"
        />

        {/* Bottom Modular Tier — Industrial Production & Export */}
        <path
          d="M27.2 42.7H47.6L43.6 50.5H27.2V42.7Z"
          fill={`url(#${botBarId})`}
        />
        <path
          d="M27.2 42.7H47.6L46.8 44.2H27.2V42.7Z"
          fill="#FFFFFF"
          fillOpacity="0.28"
        />
      </svg>
    </div>
  );
}
