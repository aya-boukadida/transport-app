import { cn } from "@/lib/utils";

type RoadVariant = "home" | "signup" | "login" | "search" | "tickets" | "booking" | "payment";

const curves: Record<Exclude<RoadVariant, "home">, { top: string; bottom: string }> = {
  signup: { top: "M740 -70 C640 80 1080 30 990 180 S1190 260 1350 130", bottom: "M-80 130 C140 -60 230 240 470 130 S890 10 1360 190" },
  login: { top: "M1040 -70 C840 90 1160 160 1330 70", bottom: "M-80 200 C170 30 260 240 500 160 S970 -10 1370 120" },
  search: { top: "M990 -50 C890 60 1160 50 1360 130", bottom: "M-70 150 C170 10 290 260 560 150 S1000 80 1370 180" },
  tickets: { top: "M1200 -90 C1120 30 1270 40 1370 20", bottom: "M-70 180 C180 80 330 230 620 140 S1080 230 1370 100" },
  booking: { top: "M960 -60 C780 70 1060 210 1350 100", bottom: "M-80 100 C150 270 270 -20 550 130 S1080 200 1370 70" },
  payment: { top: "M1110 -70 C880 40 1110 230 1360 140", bottom: "M-80 210 C200 50 270 240 550 140 S990 10 1370 150" },
};

function Highway({ d, width = 64 }: { d: string; width?: number }) {
  return <>
    <path d={d} className="road-surface" strokeWidth={width} />
    <path d={d} className="road-centerline" strokeWidth={width < 40 ? 3 : 4} />
  </>;
}

/**
 * One artery runs the whole page: in at the top-right, down the right-hand
 * channel clear of the headline, then sweeping out across the bottom. A second
 * road follows underneath it. They never cross.
 */
const HOME_ROADS = [
  {
    id: "home-road-a",
    d: "M1205 -80 C1195 40 1185 90 1175 150 C1160 240 1148 320 1142 420 C1136 550 980 620 700 660 C420 700 120 640 -180 690",
    width: 46,
    cars: [
      { dur: 24, begin: 0, color: "var(--yalla)" },
      { dur: 24, begin: -9, color: "var(--card)" },
      { dur: 24, begin: -17, color: "var(--sun)" },
    ],
  },
  {
    id: "home-road-b",
    d: "M1560 800 C1250 760 1000 820 700 790 C400 760 150 810 -180 780",
    width: 44,
    cars: [
      { dur: 19, begin: -3, color: "var(--card)" },
      { dur: 19, begin: -12, color: "var(--yalla)" },
      { dur: 19, begin: -16, color: "var(--sun)" },
    ],
  },
];

/** One full-page highway system: a road top-to-bottom on the right, another along the bottom. */
function HomeRoads() {
  return (
    <svg className="road-home" viewBox="0 0 1440 900" preserveAspectRatio="xMidYMid slice">
      {HOME_ROADS.map((road) => (
        <g key={road.id}>
          <path id={road.id} d={road.d} className="road-shoulder" strokeWidth={road.width + 14} />
          <Highway d={road.d} width={road.width} />
          {road.cars.map((car, i) => (
            <g key={i} className="road-car">
              <rect x={-17} y={-9} width={34} height={18} rx={7} fill={car.color} stroke="var(--ink)" strokeWidth={2} />
              <rect x={2} y={-6} width={9} height={12} rx={3} fill="var(--ink)" opacity={0.7} />
              <animateMotion dur={`${car.dur}s`} begin={`${car.begin}s`} repeatCount="indefinite" rotate="auto">
                <mpath href={`#${road.id}`} />
              </animateMotion>
            </g>
          ))}
        </g>
      ))}
    </svg>
  );
}

/** Decorative only: clipped within the page, below its content, with no interaction. */
export function RoadBackground({ variant }: { variant: RoadVariant }) {
  const quiet = variant === "tickets" || variant === "search";
  return (
    <div aria-hidden="true" className={cn("road-background", `road-background--${variant}`, quiet && "road-background--quiet")}>
      {variant === "home" ? <HomeRoads /> : <>
        <svg className="road-page-top" viewBox="0 0 1280 300" preserveAspectRatio="none">
          <Highway d={curves[variant].top} width={quiet ? 26 : 58} />
        </svg>
        <svg className="road-page-bottom" viewBox="0 0 1280 300" preserveAspectRatio="none">
          <Highway d={curves[variant].bottom} width={quiet ? 28 : 70} />
        </svg>
      </>}
    </div>
  );
}
