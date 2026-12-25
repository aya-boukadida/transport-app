import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { BarChart3, Bus, CalendarClock, FileText, Route as RouteIcon, Users } from "lucide-react";
import { getSession, USE_MOCK } from "@/lib/api";
import { homeFor } from "@/lib/yalla/roles";
import { RoleShell } from "@/components/yalla/role-shell";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/admin")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (session === null) {throw redirect({ to: "/auth", search: { mode: "login" } });}
    if (session.role !== "administrateur") {throw redirect({ to: homeFor(session.role), replace: true });}
  },
  head: () => ({ meta: [{ title: "Admin · Yalla" }, { name: "robots", content: "noindex" }] }),
  component: AdminLayout,
});

function AdminNav() {
  const t = useT();
  const cls = "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink hover:bg-yalla-tint";
  return (
    <>
      <Link to="/admin" activeOptions={{ exact: true }} className={cls} activeProps={{ className: "bg-yalla" }}>
        <RouteIcon className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.lines}</span>
      </Link>
      <Link to="/admin/vehicles" className={cls} activeProps={{ className: "bg-yalla" }}>
        <Bus className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.vehicles}</span>
      </Link>
      <Link to="/admin/schedules" className={cls} activeProps={{ className: "bg-yalla" }}>
        <CalendarClock className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.schedules}</span>
      </Link>
      <Link to="/admin/personnel" className={cls} activeProps={{ className: "bg-yalla" }}>
        <Users className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.staff}</span>
      </Link>
      <Link to="/admin/stats" className={cls} activeProps={{ className: "bg-yalla" }}>
        <BarChart3 className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.stats}</span>
      </Link>
      <Link to="/admin/reports" className={cls} activeProps={{ className: "bg-yalla" }}>
        <FileText className="size-4" aria-hidden="true" />
        <span className="sr-only sm:not-sr-only">{t.admin.tabs.reports}</span>
      </Link>
    </>
  );
}

function AdminLayout() {
  const t = useT();
  return (
    <RoleShell badge={t.admin.badge} nav={<AdminNav />}>
      {USE_MOCK && <p className="mb-6 rounded-2xl bg-yalla-tint px-4 py-2 text-sm font-bold text-ink">{t.admin.demoNote}</p>}
      <Outlet />
    </RoleShell>
  );
}
