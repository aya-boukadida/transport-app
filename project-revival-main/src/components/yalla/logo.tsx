import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

/** A roundabout drawn as the letter "a": a ring road around a yellow island, with an exit stem. */
function Roundabout({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <circle cx="18" cy="42" r="14" fill="none" stroke="var(--road)" strokeWidth="9" />
      <circle cx="18" cy="42" r="14" fill="none" stroke="white" strokeWidth="1.5" strokeDasharray="3 4" />
      <circle cx="18" cy="42" r="6" fill="var(--yalla)" />
      <rect x="31" y="26" width="9" height="30" rx="3" fill="var(--road)" />
      <line x1="35.5" y1="29" x2="35.5" y2="53" stroke="white" strokeWidth="1.5" strokeDasharray="3 4" />
    </g>
  );
}

/** A traffic light drawn as the letter "l". */
function TrafficLight({ x }: { x: number }) {
  return (
    <g transform={`translate(${x} 0)`}>
      <rect x="0" y="4" width="14" height="52" rx="7" fill="var(--ink)" />
      <circle cx="7" cy="15" r="4" fill="oklch(0.62 0.22 27)" />
      <circle cx="7" cy="30" r="4" fill="var(--yalla)" />
      <circle cx="7" cy="45" r="4" fill="oklch(0.68 0.17 150)" />
    </g>
  );
}

export function YallaLogo({ className, label }: { className?: string; label?: string }) {
  const t = useT();
  return (
    <svg viewBox="0 0 200 60" role="img" aria-label={label ?? t.brand.logoLabel} className={cn("h-9 w-auto", className)}>
      {/* "Y": a road that forks in two */}
      <path d="M6 4 L22 30 L38 4" fill="none" stroke="var(--road)" strokeWidth="10" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M22 30 L22 56" stroke="var(--road)" strokeWidth="10" strokeLinecap="round" />
      <path d="M8 7 L22 30 L36 7 M22 30 L22 54" fill="none" stroke="white" strokeWidth="1.5" strokeDasharray="3 4" />
      <Roundabout x={44} />
      <TrafficLight x={92} />
      <TrafficLight x={112} />
      <Roundabout x={132} />
    </svg>
  );
}

/** The winding road ribbon used behind the landing headline. */
export function RoadRibbon({ className }: { className?: string }) {
  const d = "M-20 160 C 120 40, 260 260, 420 150 S 700 40, 860 170 S 1120 280, 1300 120";
  return (
    <svg viewBox="0 0 1280 300" preserveAspectRatio="none" aria-hidden="true" className={cn("road-ribbon pointer-events-none w-full", className)}>
      <path d={d} className="road-surface" strokeWidth="64" />
      <path d={d} className="road-centerline" strokeWidth="4" />
    </svg>
  );
}
