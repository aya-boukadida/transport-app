import { Link, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import type { JSX, ReactNode } from 'react';
import { clearSession } from "@/lib/api";
import { YallaLogo } from "@/components/yalla/logo";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

export function RoleShell({ badge, nav, children }: { badge: string; nav?: ReactNode; children: ReactNode }): JSX.Element {
  const t = useT();
  const queryClient = useQueryClient();
  const navigate = useNavigate();
  async function signOut() {
    await queryClient.cancelQueries();
    queryClient.clear();
    clearSession();
    void navigate({ to: "/auth", search: { mode: "login" }, replace: true });
  }
  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="border-b-2 border-asphalt/60 bg-card">
        {/* The tabs drop to their own row when the logo, badge and tabs do not fit on one (narrow phones, long words). */}
        <div className="mx-auto flex max-w-3xl flex-wrap items-center justify-between gap-x-2 gap-y-2 px-4 py-3">
          <div className="flex shrink-0 items-center gap-2">
            <Link to="/" aria-label={t.brand.logoLabel}><YallaLogo className="h-7 sm:h-8" /></Link>
            <span className="whitespace-nowrap rounded-full bg-yalla px-2 py-0.5 text-xs font-bold text-ink">{badge}</span>
          </div>
          <nav aria-label={t.app.mainNav} className="flex shrink-0 items-center gap-1">
            {nav}
            <Button variant="ghost" size="sm" onClick={() => void signOut()}>
              <LogOut aria-hidden="true" />
              <span className="sr-only sm:not-sr-only">{t.app.logOut}</span>
            </Button>
          </nav>
        </div>
      </header>
      <main className="mx-auto w-full max-w-3xl flex-1 px-4 pb-24 pt-8 sm:px-8">{children}</main>
    </div>
  );
}
