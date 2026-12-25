import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Receipt, Ticket } from "lucide-react";
import { api, errorMessage } from "@/lib/api";
import { pageHead } from "@/lib/yalla/locale";
import { formatDate, formatPrice, formatTime } from "@/lib/yalla/format";
import { newestFirst } from "@/lib/yalla/tickets";
import { EmptyBlock, ErrorBlock, LoadingBlock } from "@/components/yalla/bits";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/_authenticated/payments")({
  head: () => pageHead("payments"),
  component: PaymentsPage,
});

function PaymentsPage() {
  const t = useT();
  const p = t.payments;
  const payments = useQuery({ queryKey: ["paiements"], queryFn: () => api.paiements() });
  const list = newestFirst(payments.data ?? []);
  return (
    <div className="mx-auto flex max-w-xl flex-col gap-6">
      <div>
        <h1 className="text-4xl font-extrabold text-road">{p.title}</h1>
        <p className="mt-1 text-sm text-muted-foreground">{p.intro}</p>
      </div>
      {payments.isPending && <LoadingBlock />}
      {payments.isError && <ErrorBlock message={errorMessage(payments.error, t)} onRetry={() => void payments.refetch()} />}
      {payments.isSuccess && list.length === 0 && <EmptyBlock icon={<Receipt className="size-7" aria-hidden="true" />} title={p.empty} text={p.emptyText} />}
      {list.length > 0 && (
        <ul className="flex flex-col gap-3">
          {list.map((payment) => {
            const refunded = payment.statut === "rembourse";
            return (
              <li key={payment.id} className="flex flex-col gap-3 rounded-[1.75rem] border-2 border-asphalt bg-card p-4">
                <div className="flex flex-wrap items-start justify-between gap-x-3 gap-y-2">
                  <p className={cn("text-2xl font-extrabold tabular-nums text-ink", refunded && "line-through decoration-2")}>{formatPrice(payment.montant)}</p>
                  <span className={cn("shrink-0 rounded-full px-3 py-1 text-sm font-bold", refunded ? "bg-asphalt text-ink" : "bg-valid text-card")}>
                    {refunded ? p.statuses.rembourse : payment.statut === "valide" ? p.statuses.valide : payment.statut}
                  </span>
                </div>
                <dl className="grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-1 text-sm">
                  <dt className="font-bold text-ink">{p.paidOn}</dt>
                  <dd className="text-muted-foreground">{formatDate(payment.date_paiement)}, {formatTime(payment.date_paiement)}</dd>
                  <dt className="font-bold text-ink">{p.method}</dt>
                  <dd className="text-muted-foreground">{payment.methode === "simule" ? p.methods.simule : payment.methode}</dd>
                  <dt className="font-bold text-ink">{p.booking}</dt>
                  <dd className="text-muted-foreground"><bdi>#{payment.reservation_id}</bdi></dd>
                </dl>
                <Link to="/tickets" hash={`ticket-${payment.reservation_id}`} className={cn(buttonVariants({ variant: "outline", size: "sm" }), "self-start")}>
                  <Ticket aria-hidden="true" />{p.viewTicket}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
