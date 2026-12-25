import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { ListChecks, ScanLine } from "lucide-react";
import { getSession } from "@/lib/api";
import { homeFor } from "@/lib/yalla/roles";
import { RoleShell } from "@/components/yalla/role-shell";
import { DriverLiveProvider, useDriverLive } from "@/components/yalla/driver-live";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/driver")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (!session) {throw redirect({ to: "/auth", search: { mode: "login" } });}
    if (session.role !== "chauffeur") {throw redirect({ to: homeFor(session.role), replace: true });}
  },
  head: () => ({ meta: [{ title: "Driver · Yalla" }, { name: "robots", content: "noindex" }] }),
  component: DriverLayout,
});

function DriverNav() {
  const t = useT();
  const { totalNew } = useDriverLive();
  const cls = "relative inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink hover:bg-yalla-tint";
  return (
    <>
      <Link to="/driver" activeOptions={{ exact: true }} className={cls} activeProps={{ className: "bg-yalla" }}>
        <ListChecks className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.driver.tripsTab}</span>
        {totalNew > 0 && (
          <span className="rounded-full bg-destructive px-1.5 text-xs text-white" aria-label={t.driver.newOnTrips(totalNew)}>{totalNew}</span>
        )}
      </Link>
      <Link to="/driver/scan" className={cls} activeProps={{ className: "bg-yalla" }}>
        <ScanLine className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.driver.scanTab}</span>
      </Link>
    </>
  );
}

function DriverLayout() {
  const t = useT();
  return (
    <DriverLiveProvider>
      <RoleShell badge={t.app.driverBadge} nav={<DriverNav />}>
        <Outlet />
      </RoleShell>
    </DriverLiveProvider>
  );
}
