import { homeFor } from "@/lib/yalla/roles";
import { LanguageSwitcher } from "@/components/yalla/language-switcher";
import { createFileRoute, Link, Outlet, redirect, useLocation } from "@tanstack/react-router";
import { LogOut, MapPinned, Receipt, Search, Ticket, UserRound } from "lucide-react";
import { getSession } from "@/lib/api";
import { useSignOut } from "@/lib/yalla/use-sign-out";
import { YallaLogo } from "@/components/yalla/logo";
import { RoadBackground } from "@/components/yalla/road-background";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ location }) => {
    const session = getSession();
    if (!session) {
      const search = location.pathname === "/where" ? new URLSearchParams(location.searchStr) : new URLSearchParams();
      const from = search.get("from");
      const to = search.get("to");
      throw redirect({ to: "/auth", search: { mode: "login", ...(from ? { from } : {}), ...(to ? { to } : {}) } });
    }
    if (session.role !== "passager") { throw redirect({ to: homeFor(session.role), replace: true }); }
  },
  component: AppShell,
});

function AppShell() {
  const t = useT();
  const pathname = useLocation({ select: (location) => location.pathname });
  const variant = pathname === "/book" ? "booking" : pathname === "/pay" ? "payment" : pathname === "/tickets" ? "tickets" : "search";
  const yellow = variant === "booking" || variant === "payment";

  const signOut = useSignOut();

  const linkClass = "inline-flex h-10 items-center gap-2 rounded-full px-3 text-sm font-bold text-ink hover:bg-yalla-tint";
  return (
    <div className={cn("relative isolate flex min-h-screen flex-col overflow-hidden", yellow ? "bg-yalla" : "bg-background")}>
      <RoadBackground variant={variant} />
      <header className="relative z-10 border-b-2 border-asphalt/60 bg-card">
        <div className="mx-auto grid max-w-3xl grid-cols-[minmax(0,1fr)_auto] items-center gap-2 px-4 py-3 sm:flex sm:flex-wrap sm:justify-between">
          <Link to="/" aria-label={t.brand.logoLabel} className="min-w-0 sm:shrink-0">
            <YallaLogo className="h-7 max-w-full sm:h-8" />
          </Link>
          <nav aria-label={t.app.mainNav} className="flex shrink-0 items-center gap-1">
            <Link to="/where" className={linkClass} activeProps={{ className: "bg-yalla" }}>
              <Search className="size-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.passenger.searchTitle}</span>
            </Link>
            <Link to="/tickets" className={linkClass} activeProps={{ className: "bg-yalla" }}>
              <Ticket className="size-4" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.app.myTickets}</span>
            </Link>
            <Link to="/louages" className={linkClass} activeProps={{ className: "bg-yalla" }}><MapPinned className="size-4" aria-hidden="true" /><span className="sr-only sm:not-sr-only">{t.louages.title}</span></Link>
            <Link to="/payments" className={linkClass} activeProps={{ className: "bg-yalla" }}><Receipt className="size-4" aria-hidden="true" /><span className="sr-only">{t.payments.nav}</span></Link>
            <Link to="/profile" className={linkClass} activeProps={{ className: "bg-yalla" }}><UserRound className="size-4" aria-hidden="true" /><span className="sr-only">{t.profile.nav}</span></Link>
            {/* On phones the header has no room left: log out from the profile page. */}
            <Button variant="ghost" size="sm" className="hidden sm:inline-flex" onClick={() => void signOut()}>
              <LogOut className="rtl:rotate-180" aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.app.logOut}</span>
            </Button>
          </nav>
          <div className="col-span-2 flex justify-end sm:col-span-1 sm:ms-auto"><LanguageSwitcher /></div>
        </div>
      </header>
      <main className="relative z-10 mx-auto w-full max-w-3xl flex-1 px-4 pb-36 pt-8 sm:px-8">
        <Outlet />
      </main>
    </div>
  );
}
