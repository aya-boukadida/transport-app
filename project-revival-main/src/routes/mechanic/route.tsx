import { createFileRoute, Link, Outlet, redirect } from "@tanstack/react-router";
import { Wrench } from "lucide-react";
import { getSession } from "@/lib/api";
import { homeFor } from "@/lib/yalla/roles";
import { RoleShell } from "@/components/yalla/role-shell";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/mechanic")({
  ssr: false,
  beforeLoad: () => {
    const session = getSession();
    if (session === null) {throw redirect({ to: "/auth", search: { mode: "login" } });}
    if (session.role !== "mecanicien") {throw redirect({ to: homeFor(session.role), replace: true });}
  },
  head: () => ({ meta: [{ title: "Mechanic · Yalla" }, { name: "robots", content: "noindex" }] }),
  component: MechanicLayout,
});

function MechanicNav() {
  const t = useT();
  return (
    <Link to="/mechanic" activeOptions={{ exact: true }} className="inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink hover:bg-yalla-tint" activeProps={{ className: "bg-yalla" }}>
      <Wrench className="size-4" aria-hidden="true" />
      <span className="sr-only sm:not-sr-only">{t.mechanic.nav}</span>
    </Link>
  );
}

function MechanicLayout() {
  const t = useT();
  return (
    <RoleShell badge={t.app.mechanicBadge} nav={<MechanicNav />}>
      <Outlet />
    </RoleShell>
  );
}
