import { pageHead } from "@/lib/yalla/locale";
import { createFileRoute } from "@tanstack/react-router";
import { PaymentFlow } from "@/components/yalla/payment-flow";

export const Route = createFileRoute("/_authenticated/pay")({
  validateSearch: (search: Record<string, unknown>): { id?: number; from?: number; to?: number; seat?: number; reservation?: number } => {
    const out: { id?: number; from?: number; to?: number; seat?: number; reservation?: number } = {};
    for (const key of ["id", "from", "to", "seat", "reservation"] as const) {
      const value = Number(search[key]);
      if (Number.isInteger(value) && value > 0) out[key] = value;
    }
    return out;
  },
  head: () => pageHead("pay"),
  component: PayPage,
});

function PayPage() {
  const { id, from, to, seat, reservation } = Route.useSearch();
  return <PaymentFlow key={`${id}-${seat}-${reservation}`} tripId={id ?? 0} from={from ?? 0} to={to ?? 0} seat={seat ?? 0} {...(reservation === undefined ? {} : { reservationId: reservation })} />;
}