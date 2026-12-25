import { pageHead } from "@/lib/yalla/locale";
import { createFileRoute } from "@tanstack/react-router";
import { BookingFlow } from "@/components/yalla/booking-flow";

export const Route = createFileRoute("/_authenticated/book")({
  validateSearch: (search: Record<string, unknown>): { id?: number; from?: number; to?: number; conflict?: boolean } => {
    const out: { id?: number; from?: number; to?: number; conflict?: boolean } = {};
    for (const key of ["id", "from", "to"] as const) {
      const n = Number(search[key]);
      if (Number.isInteger(n) && n > 0) out[key] = n;
    }
    if (search["conflict"] === true || search["conflict"] === "true") out.conflict = true;
    return out;
  },
  head: () => pageHead("book"),
  component: BookPage,
});

function BookPage() {
  const { id, from, to, conflict } = Route.useSearch();
  return <BookingFlow key={`${id}-${conflict}`} tripId={id ?? null} from={from ?? 0} to={to ?? 0} conflict={conflict ?? false} />;
}
