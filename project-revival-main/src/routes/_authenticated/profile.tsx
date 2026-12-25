import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { LogOut } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { pageHead } from "@/lib/yalla/locale";
import { useSignOut } from "@/lib/yalla/use-sign-out";
import { ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { Button } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";

export const Route = createFileRoute("/_authenticated/profile")({
  head: () => pageHead("profile"),
  component: ProfilePage,
});

function ProfilePage() {
  const t = useT();
  const p = t.profile;
  const signOut = useSignOut();
  const me = useQuery({ queryKey: ["me"], queryFn: () => api.me() });
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <h1 className="text-4xl font-extrabold text-road">{p.title}</h1>
      {me.isPending && <LoadingBlock />}
      {me.isError && <ErrorBlock message={errorMessage(me.error, t)} onRetry={() => void me.refetch()} />}
      {me.isSuccess && (
        <dl className="grid gap-x-4 gap-y-3 rounded-[1.75rem] border-2 border-asphalt bg-card p-4 sm:grid-cols-[auto_minmax(0,1fr)]">
          <dt className="text-sm font-bold text-muted-foreground">{p.name}</dt>
          <dd className="min-w-0 break-words font-bold text-ink">{me.data.prenom} {me.data.nom}</dd>
          <dt className="text-sm font-bold text-muted-foreground">{p.email}</dt>
          <dd className="min-w-0 break-all font-bold text-ink"><bdi>{me.data.email}</bdi></dd>
          <dt className="text-sm font-bold text-muted-foreground">{p.phone}</dt>
          <dd className="min-w-0 font-bold text-ink">{me.data.telephone ? <bdi>{me.data.telephone}</bdi> : <span className="font-normal text-muted-foreground">{p.noPhone}</span>}</dd>
          <dt className="text-sm font-bold text-muted-foreground">{p.role}</dt>
          <dd><span className="rounded-full bg-yalla px-3 py-1 text-sm font-bold text-ink">{p.roles[me.data.role]}</span></dd>
        </dl>
      )}
      <Button variant="outline" size="lg" onClick={() => void signOut()}>
        <LogOut className="rtl:rotate-180" aria-hidden="true" />{t.app.logOut}
      </Button>
    </div>
  );
}
