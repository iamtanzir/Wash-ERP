import { useId } from "react";
import { cn } from "../lib/utils";

interface ErpLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-8 h-8",
  md: "w-10 h-10",
  lg: "w-16 h-16",
};

/**
 * ERP SYSTEM — Minimal Crystal Glass Transparent 3D Full-HD Vector Logo (0° Upright)
 * Zero opaque white box — pure transparent crystal glass 3D bezel, refracted gloss,
 * translucent etched gears & orbits, vibrant royal-blue 3D ERP display, and 6 floating 3D tiles.
 */
export default function ErpLogo({ size = "md", className }: ErpLogoProps) {
  const uid = useId().replace(/:/g, "");
  const glassBodyId = `erp-glass-body-${uid}`;
  const glassRimId = `erp-glass-rim-${uid}`;
  const glassGlareId = `erp-glass-glare-${uid}`;
  const screenBgId = `erp-screen-bg-${uid}`;
  const purpleGradId = `erp-purple-${uid}`;
  const greenGradId = `erp-green-${uid}`;
  const navyGradId = `erp-navy-${uid}`;
  const crystalTileId = `erp-crystal-tile-${uid}`;
  const shadowId = `erp-3d-shadow-${uid}`;

  return (
    <div
      className={cn(
        "relative inline-flex items-center justify-center shrink-0 select-none bg-transparent",
        SIZE_MAP[size],
        className
      )}
    >
      <svg
        viewBox="12 16 216 196"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        role="img"
        aria-label="ERP SYSTEM Logo"
        className="w-full h-full overflow-visible drop-shadow-[0_10px_22px_rgba(37,99,235,0.34)]"
      >
        <defs>
          {/* Crystal Glass Transparent 3D Monitor Casing */}
          <linearGradient id={glassBodyId} x1="42" y1="48" x2="196" y2="178" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.46" />
            <stop offset="45%" stopColor="#BAE6FD" stopOpacity="0.22" />
            <stop offset="100%" stopColor="#60A5FA" stopOpacity="0.14" />
          </linearGradient>

          <linearGradient id={glassRimId} x1="45" y1="52" x2="195" y2="174" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.92" />
            <stop offset="50%" stopColor="#7DD3FC" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0.65" />
          </linearGradient>

          {/* Diagonal Crystal Specular Glass Reflection */}
          <linearGradient id={glassGlareId} x1="54" y1="62" x2="150" y2="148" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.42" />
            <stop offset="55%" stopColor="#FFFFFF" stopOpacity="0.06" />
            <stop offset="100%" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>

          <linearGradient id={screenBgId} x1="54" y1="62" x2="186" y2="164" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor="#3B82F6" stopOpacity="0.94" />
            <stop offset="52%" stopColor="#1D4ED8" stopOpacity="0.96" />
            <stop offset="100%" stopColor="#1E3A8A" stopOpacity="0.98" />
          </linearGradient>

          <linearGradient id={purpleGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#7C5CFF" />
            <stop offset="100%" stopColor="#431EC4" />
          </linearGradient>

          <linearGradient id={greenGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#10E0AA" />
            <stop offset="100%" stopColor="#04966F" />
          </linearGradient>

          <linearGradient id={navyGradId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#233AA8" />
            <stop offset="100%" stopColor="#0C175C" />
          </linearGradient>

          <linearGradient id={crystalTileId} x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stopColor="#FFFFFF" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#DBEAFE" stopOpacity="0.58" />
          </linearGradient>

          <filter id={shadowId} x="-30%" y="-30%" width="160%" height="160%">
            <feDropShadow dx="0" dy="6" stdDeviation="4.5" floodColor="#020617" floodOpacity="0.34" />
          </filter>
        </defs>

        {/* Translucent Crystal Dashed Orbits (Left & Right) */}
        <circle
          cx="44"
          cy="118"
          r="30"
          stroke="#93C5FD"
          strokeOpacity="0.42"
          strokeWidth="2.2"
          strokeDasharray="5 5"
        />
        <circle
          cx="196"
          cy="118"
          r="30"
          stroke="#93C5FD"
          strokeOpacity="0.42"
          strokeWidth="2.2"
          strokeDasharray="5 5"
        />

        {/* Etched Transparent Crystal Gears (Top-Left) */}
        <g transform="translate(76 47)" fill="#BAE6FD" fillOpacity="0.24" stroke="#E0F2FE" strokeOpacity="0.35" strokeWidth="1">
          <circle cx="0" cy="0" r="18" />
          <rect x="-3.8" y="-23.5" width="7.6" height="47" rx="2.4" />
          <rect x="-3.8" y="-23.5" width="7.6" height="47" rx="2.4" transform="rotate(45)" />
          <rect x="-3.8" y="-23.5" width="7.6" height="47" rx="2.4" transform="rotate(90)" />
          <rect x="-3.8" y="-23.5" width="7.6" height="47" rx="2.4" transform="rotate(135)" />
          <circle cx="0" cy="0" r="8" fill="#0F172A" fillOpacity="0.22" />
        </g>
        <g transform="translate(114 40)" fill="#BAE6FD" fillOpacity="0.2" stroke="#E0F2FE" strokeOpacity="0.32" strokeWidth="1">
          <circle cx="0" cy="0" r="12.5" />
          <rect x="-2.8" y="-17" width="5.6" height="34" rx="1.8" />
          <rect x="-2.8" y="-17" width="5.6" height="34" rx="1.8" transform="rotate(45)" />
          <rect x="-2.8" y="-17" width="5.6" height="34" rx="1.8" transform="rotate(90)" />
          <rect x="-2.8" y="-17" width="5.6" height="34" rx="1.8" transform="rotate(135)" />
          <circle cx="0" cy="0" r="5.5" fill="#0F172A" fillOpacity="0.22" />
        </g>

        {/* 3D Crystal Glass Monitor Stand */}
        <rect x="108" y="170" width="24" height="15" rx="3" fill={`url(#${glassBodyId})`} stroke={`url(#${glassRimId})`} strokeWidth="1.2" />
        <rect x="82" y="182" width="76" height="10" rx="5" fill={`url(#${glassBodyId})`} stroke={`url(#${glassRimId})`} strokeWidth="1.3" />

        {/* 3D Extruded Crystal Thickness Behind Monitor */}
        <rect
          x="45"
          y="60"
          width="150"
          height="116"
          rx="18"
          fill="#1E40AF"
          fillOpacity="0.28"
        />

        {/* Upright Crystal Glass Transparent 3D Monitor Casing (0° Straight) */}
        <rect
          x="45"
          y="54"
          width="150"
          height="116"
          rx="18"
          fill={`url(#${glassBodyId})`}
          stroke={`url(#${glassRimId})`}
          strokeWidth="2"
          filter={`url(#${shadowId})`}
        />

        {/* Inner Deep Royal Blue 3D Glass ERP Screen */}
        <rect
          x="54"
          y="63"
          width="132"
          height="98"
          rx="11"
          fill={`url(#${screenBgId})`}
          stroke="#93C5FD"
          strokeOpacity="0.45"
          strokeWidth="1.2"
        />

        {/* Crystal Glass Diagonal Light Sheen Across Screen */}
        <path
          d="M55 74C55 68 60 64 66 64H152L88 160H66C60 160 55 155 55 149V74Z"
          fill={`url(#${glassGlareId})`}
        />

        {/* Bold 3D Extruded White "ERP" Typography (Perfectly Straight 0°) */}
        <text
          x="118.5"
          y="129.5"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, Outfit, Segoe UI, Arial, sans-serif"
          fontWeight="900"
          fontSize="43"
          letterSpacing="2.5"
          fill="#0F172A"
          fillOpacity="0.45"
        >
          ERP
        </text>
        <text
          x="120"
          y="127"
          textAnchor="middle"
          fontFamily="Plus Jakarta Sans, Outfit, Segoe UI, Arial, sans-serif"
          fontWeight="900"
          fontSize="43"
          letterSpacing="2.5"
          fill="#FFFFFF"
        >
          ERP
        </text>

        {/* TILE 1 (Left Center): 3D Crystal Frosted Glass Sync Circle */}
        <g filter={`url(#${shadowId})`}>
          <circle cx="44" cy="121" r="23.5" fill="#1E3A8A" fillOpacity="0.32" />
          <circle cx="44" cy="118" r="23.5" fill={`url(#${crystalTileId})`} stroke="#FFFFFF" strokeOpacity="0.88" strokeWidth="1.8" />
          <path d="M34.5 116A10 10 0 0 1 51.5 110.5" stroke="#1D4ED8" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M52.8 106.2L53.4 113.2L46.8 111.8Z" fill="#1D4ED8" />
          <path d="M53.5 120A10 10 0 0 1 36.5 125.5" stroke="#1D4ED8" strokeWidth="3.6" strokeLinecap="round" />
          <path d="M35.2 129.8L34.6 122.8L41.2 124.2Z" fill="#1D4ED8" />
        </g>

        {/* TILE 2 (Top-Left): 3D Crystal-Beveled Purple Finance & Coins Tile */}
        <g filter={`url(#${shadowId})`}>
          <rect x="65" y="35" width="38" height="38" rx="9" fill="#2E1065" fillOpacity="0.65" />
          <rect x="65" y="31" width="38" height="38" rx="9" fill={`url(#${purpleGradId})`} stroke="#C4B5FD" strokeOpacity="0.6" strokeWidth="1.4" />
          <ellipse cx="80" cy="59.5" rx="7.5" ry="2.6" fill="#F59E0B" />
          <path d="M72.5 55.5V59.5C72.5 61 75.8 62.1 80 62.1C84.2 62.1 87.5 61 87.5 59.5V55.5Z" fill="#FBBF24" />
          <ellipse cx="80" cy="55.5" rx="7.5" ry="2.6" fill="#FDE047" />
          <path d="M72.5 51.5V55.5C72.5 57 75.8 58.1 80 58.1C84.2 58.1 87.5 57 87.5 55.5V51.5Z" fill="#F59E0B" />
          <ellipse cx="80" cy="51.5" rx="7.5" ry="2.6" fill="#FDE047" />
          <circle cx="88.5" cy="44.5" r="7.5" fill="#FBBF24" stroke="#FFFFFF" strokeWidth="1.5" />
          <text x="88.5" y="48" textAnchor="middle" fontFamily="Arial, sans-serif" fontWeight="800" fontSize="10" fill="#FFFFFF">$</text>
        </g>

        {/* TILE 3 (Top-Right): 3D Crystal-Beveled Emerald Pie Chart Tile */}
        <g filter={`url(#${shadowId})`}>
          <rect x="150" y="35" width="38" height="38" rx="9" fill="#064E3B" fillOpacity="0.6" />
          <rect x="150" y="31" width="38" height="38" rx="9" fill={`url(#${greenGradId})`} stroke="#A7F3D0" strokeOpacity="0.65" strokeWidth="1.4" />
          <circle cx="169" cy="50" r="11.5" fill="#FFFFFF" />
          <path d="M169 50V38.5A11.5 11.5 0 0 1 179.8 46L169 50Z" fill="#FBBF24" />
          <path d="M169 50V38.5M169 50L179.8 46" stroke="#04966F" strokeWidth="1.5" strokeLinecap="round" />
        </g>

        {/* TILE 4 (Right Center): 3D Crystal-Beveled Dark Navy Code Window Tile */}
        <g filter={`url(#${shadowId})`}>
          <rect x="174" y="102" width="42" height="38" rx="9" fill="#020617" fillOpacity="0.65" />
          <rect x="174" y="98" width="42" height="38" rx="9" fill={`url(#${navyGradId})`} stroke="#93C5FD" strokeOpacity="0.55" strokeWidth="1.4" />
          <rect x="180" y="104" width="12" height="3" rx="1.5" fill="#FFFFFF" fillOpacity="0.9" />
          <rect x="198" y="104" width="4" height="3" rx="1" fill="#F59E0B" />
          <rect x="204" y="104" width="4" height="3" rx="1" fill="#FBBF24" />
          <path d="M188.5 115.5L183 120.5L188.5 125.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M197 114L193 127" stroke="#FFFFFF" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M201.5 115.5L207 120.5L201.5 125.5" stroke="#FFFFFF" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* TILE 5 (Bottom-Left): 3D Crystal-Beveled Violet Bar Chart Tile */}
        <g filter={`url(#${shadowId})`}>
          <rect x="46" y="160" width="42" height="42" rx="10" fill="#2E1065" fillOpacity="0.65" />
          <rect x="46" y="156" width="42" height="42" rx="10" fill={`url(#${purpleGradId})`} stroke="#C4B5FD" strokeOpacity="0.6" strokeWidth="1.4" />
          <path d="M53.5 164V189.5H81" stroke="#C4B5FD" strokeWidth="1.6" strokeLinecap="round" />
          <rect x="56.5" y="181" width="3.5" height="7.5" rx="1" fill="#C4B5FD" />
          <rect x="62" y="177" width="3.5" height="11.5" rx="1" fill="#DDD6FE" />
          <rect x="67.5" y="179" width="3.5" height="9.5" rx="1" fill="#C4B5FD" />
          <rect x="73" y="172" width="3.5" height="16.5" rx="1" fill="#EDE9FE" />
          <path d="M56.5 178L63.5 172L69.5 174L77.5 166" stroke="#FFFFFF" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
        </g>

        {/* TILE 6 (Bottom-Right): 3D Crystal Frosted Glass Users Tile */}
        <g filter={`url(#${shadowId})`}>
          <rect x="150" y="160" width="42" height="42" rx="10" fill="#1E3A8A" fillOpacity="0.34" />
          <rect x="148" y="156" width="42" height="42" rx="10" fill={`url(#${crystalTileId})`} stroke="#FFFFFF" strokeOpacity="0.88" strokeWidth="1.6" />
          <circle cx="158.5" cy="173.5" r="3.4" fill="#60A5FA" />
          <path d="M153.5 184C153.5 180.5 155.7 178.5 158.5 178.5C161.3 178.5 163.5 180.5 163.5 184Z" fill="#60A5FA" />
          <circle cx="179.5" cy="173.5" r="3.4" fill="#60A5FA" />
          <path d="M174.5 184C174.5 180.5 176.7 178.5 179.5 178.5C182.3 178.5 184.5 180.5 184.5 184Z" fill="#60A5FA" />
          <circle cx="169" cy="171.5" r="4.3" fill="#2563EB" />
          <path d="M162.2 184.5C162.2 180.2 165.2 177.5 169 177.5C172.8 177.5 175.8 180.2 175.8 184.5Z" fill="#2563EB" />
        </g>
      </svg>
    </div>
  );
}
