import { cn } from "../lib/utils";

interface ErpLogoProps {
  size?: "sm" | "md" | "lg";
  className?: string;
}

const SIZE_MAP = {
  sm: "w-9 h-9 rounded-xl",
  md: "w-11 h-11 rounded-2xl",
  lg: "w-20 h-20 rounded-2xl",
};

export default function ErpLogo({ size = "md", className }: ErpLogoProps) {
  return (
    <div
      className={cn(
        "relative overflow-hidden shrink-0 bg-[#0B1120] border border-sky-400/30 shadow-[0_0_20px_rgba(56,189,248,0.22)]",
        SIZE_MAP[size],
        className
      )}
    >
      <img
        src="/erp-logo.jpg"
        alt="ERP SYSTEM Logo"
        referrerPolicy="no-referrer"
        className="w-full h-full object-cover scale-[1.08]"
      />
    </div>
  );
}
