<!-- LOVABLE:BEGIN -->
> [!IMPORTANT]
> This project is connected to [Lovable](https://lovable.dev). Avoid rewriting
> published git history — force pushing, or rebasing/amending/squashing commits
> that are already pushed — as it rewrites history on Lovable's side and the
> user will likely lose their project history.
>
> Commits you push to the connected branch sync back to Lovable and show up in
> the editor, so keep the branch in a working state.

## What Lovable manages

Rules outside this block are the project's own. Change the pieces below in
Lovable, not by hand. With the [Lovable MCP](https://mcp.lovable.dev)
connected, `send_message` asks Lovable to do it; otherwise ask the user to
use the editor.

- **Database.** Do not add or edit `supabase/migrations/` or `drizzle/`.
  Ask Lovable to change the schema.
- **Generated files.** Do not edit a file whose header says it is automatically
  generated.
- **AI gateway.** Keep model calls on Lovable's gateway, and keep
  `LOVABLE_API_KEY` out of browser code.
- **Connectors.** Lovable provides native connectors. `list_connectors` shows
  which are enabled; `get_connector_setup_url` only returns the dashboard link. When a
  connector is enabled, calls go through the connector gateway and need
  `LOVABLE_API_KEY`. When Lovable does not provide one, users can bring their
  own key and store it in Secrets.
- **Secrets.** Lovable manages them. Do not put secret values in the repo.
<!-- LOVABLE:END -->


## Linting

The `lint` script runs Oxlint with the rules in `oxlint.config.ts`.
Run it after changing code and fix each finding in the code: do not disable a
rule, add an ignore or add a cast. Fix type errors first.

Common findings:

- Unhandled promise: `await` it, return it or give it a `.catch()`. Use `void`
  only when a failure needs no handling.
- `as` cast: check the value instead.
- `sort()` or `reverse()`: use `toSorted()` or `toReversed()`.
- Impure render: read the clock, random values and refs in an effect or a
  handler.
- Component defined inside a component: move it to module level.
- File over 600 lines: move a component, hook or helper into its own file.

## Yalla app
- All network calls live in src/lib/api.ts and hit the owner's REST API (yalla-api-contract.md) only — why: the owner runs their own backend; Lovable Cloud/Supabase must not be used for data or sign-in.
- Base URL from VITE_API_URL (fallback http://<host>:3000); demo mode when VITE_USE_MOCK=true returns fake data in the contract shapes. Defaults live in .env.development / .env.production.
- Session token lives in sessionStorage; any 401 on a protected call clears it and goes to /auth?mode=login&expired=1.
- Server French `erreur` text is never shown; map HTTP status to localized messages via errorMessage().
- Booking = POST /reservations then POST /paiements; on payment failure DELETE the reservation (bookAndPay).
- Never add a route that is not in the contract; mark planned routes TODO.
- UI copy lives in src/locales/{en,fr,ar}.json and is read through react-i18next; the typed useT facade preserves existing callers — why: all visible copy and live errors must switch languages without changing API data.
- Initialize translations with English for SSR and detect/persist browser preferences only after mount; use Intl for localized display and leave API identifiers and machine dates unchanged — why: prevent hydration mismatches and protect contract semantics.
- Payment form validation lives in a browser-safe pure module; sensitive fields stay in component state and only trip/seat IDs enter bookAndPay — why: simulated checkout must never persist or transmit card data.
- Seat selection and checkout are separate authenticated pages sharing a booking header; URLs carry only trip/station/seat identifiers — why: users can return to seats without persisting payment inputs.
- Decorative highways use the shared RoadBackground component with per-page SVG curves and CSS road tokens; the homepage uses two non-crossing roads anchored to the bottom with animated cars (hidden for reduced motion), kept clear of the header — why: decorations stay clean in every language and never cover content.
- Roles are passager | chauffeur | mecanicien | administrateur; homeFor() in src/lib/yalla/roles.ts is the single map from role to landing area — why: every guard redirects through it.
- errorMessage(error, t, context?) maps HTTP status to text; a screen passes a context key (errors.conflicts.*) to override only the 409 text — why: conflicts mean different things per screen.
- Contract schemas and types live in src/lib/api-schemas.ts and session storage helpers in src/lib/api-session.ts; api.ts re-exports both and keeps every network call — why: keeps api.ts under the lint line limit without changing callers.
- Leaflet and MapLibre CSS are imported at the top of src/styles.css, and map pin styles (.yalla-louage-marker*) live there too — why: without them map pins render outside the map.
- Argument names in src/lib/yalla/text-arguments.json must equal the {{placeholders}} in src/locales/*.json — why: a mismatch shows the raw placeholder to users.
- Demo data for admin lines and vehicles lives in src/lib/api-demo-fleet.ts (createFleetMock, no network), and ApiError in src/lib/api-error.ts; api.ts re-exports ApiError — why: keeps api.ts under the line limit and lets tests exercise the demo rules directly.
- Admin forms keep fare/distance/seats as text (LineForm, VehicleForm) and convert with toLigneInput(); the API takes numbers and answers tarif/distance_km as strings — why: matches documentation_de_l_api.md.
- Deleting from an admin list goes through ConfirmDelete (AlertDialog), which stays open and shows the errorMessage() text when the server refuses — why: a 409 must explain what to do first.
- Admin stats read GET /admin/statistiques (no period filter); counts are coerced from strings, the cancellation rate is computed from the counts in src/lib/yalla/stats.ts, and demo figures come from src/lib/api-demo-stats.ts — why: the server's rate scale is not documented and the page must match the timetable in demo mode.
- Staff: the one-time temporary password stays in page state for TempPasswordDialog only — why: never stored or shown twice.
- Reports: GET /rapports is read loosely (reportsOf() in yalla/reports.ts), POST reply ignored, CSV fetched as a Blob via sendRaw() — why: shapes undocumented; export needs the token.
- Mechanic: filters live in the URL; rules in yalla/mechanic.ts; its demo routes share the admin demo vehicles — why: a repair must show in admin too.
- AdminDictionary lives in yalla/en-admin.ts — why: en.ts line limit.
- Tickets: payment badge = paymentState() over GET /paiements (yalla/tickets.ts); seat/trip changes use api.updateReservation; /pay?reservation=<id> makes PaymentFlow pay an existing booking — why: one payment form, testable rules.
- seedMock() in api.ts seeds paid, unpaid and refunded demo bookings once per session — why: every payment state reachable in demo.
- Passenger louage map refetches every LOUAGE_REFRESH_MS (30 s); LOUAGE_POLL_MS (10 s) is the driver's sharing interval.
- Sign out through useSignOut() (yalla/use-sign-out.ts) — why: header and profile clear the session the same way.
- Driver trips: GET /chauffeur/horaires is off-contract (TODO, VITE_CHAUFFEUR_HORAIRES=true only); fallback GET /horaires via tripsFromTimetable(), booking count null — why: no invented routes.
- POST /positions sends the trip's vehicule_id + en_service; 403 = not assigned, sharing stops (shareIssue()).
