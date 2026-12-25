import { homeFor } from "@/lib/yalla/roles";
import { i18n } from "@/lib/yalla/locale";
import { LanguageSwitcher } from "@/components/yalla/language-switcher";
import { pageHead } from "@/lib/yalla/locale";
import { useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowLeft, Eye, EyeOff, TrainFront, Bus, CarFront } from "lucide-react";
import { toast } from "sonner";
import { ApiError, USE_MOCK, api, setSession } from "@/lib/api";
import { YallaLogo } from "@/components/yalla/logo";
import { RoadBackground } from "@/components/yalla/road-background";
import { TextField } from "@/components/yalla/fields";
import { Button, buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";

type Mode = "signup" | "login";

export const Route = createFileRoute("/auth")({
  validateSearch: (search: Record<string, unknown>): { mode?: Mode; expired?: 1; from?: string; to?: string } => ({
    ...(search["mode"] === "signup" || search["mode"] === "login" ? { mode: search["mode"] } : {}),
    ...(String(search["expired"]) === "1" ? { expired: 1 as const } : {}),
    ...(typeof search["from"] === "string" ? { from: search["from"] } : {}),
    ...(typeof search["to"] === "string" ? { to: search["to"] } : {}),
  }),
  head: () => pageHead("auth"),
  component: AuthPage,
});

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

function AuthPage() {
  const t = useT();
  const navigate = useNavigate();
  const search = Route.useSearch();
  const mode: Mode = search.mode ?? "login";
  const [prenom, setPrenom] = useState("");
  const [nom, setNom] = useState("");
  const [email, setEmail] = useState("");
  const [telephone, setTelephone] = useState("");
  const [password, setPassword] = useState("");
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState("");

  function validate() {
    const e: Record<string, string> = {};
    if (mode === "signup") {
      if (!prenom.trim()) e["prenom"] = "auth.errors.firstName";
      if (!nom.trim()) e["nom"] = "auth.errors.lastName";
      if (telephone && !/^\d{8,15}$/.test(telephone)) e["telephone"] = "auth.errors.phone";
    }
    if (!EMAIL_RE.test(email)) e["email"] = "auth.errors.email";
    if (password.length < 8) e["password"] = "auth.errors.password";
    setErrors(e);
    return Object.keys(e).length === 0;
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!validate()) return;
    setBusy(true);
    try {
      if (mode === "signup") {
        await api.register({
          nom: nom.trim(),
          prenom: prenom.trim(),
          email,
          mot_de_passe: password,
          ...(telephone ? { telephone } : {}),
        });
      }
      const session = await api.login(email, password);
      setSession(session);
      toast.success(mode === "signup" ? t.auth.welcome : t.auth.loggedIn);
      if (session.role !== "passager") { void navigate({ to: homeFor(session.role) }); }
      else void navigate({ to: "/where", search: { ...(search.from ? { from: search.from } : {}), ...(search.to ? { to: search.to } : {}) } });
    } catch (error) {
      const status = error instanceof ApiError ? error.status : 500;
      if (status === 409) setFormError("auth.errors.emailTaken");
      else if (status === 401) setFormError("auth.errors.wrongCredentials");
      else if (status === 429) setFormError("auth.errors.locked");
      else if (status === 400) setFormError("errors.invalid");
      else if (status === 0) setFormError("errors.network");
      else setFormError("errors.server");
    } finally {
      setBusy(false);
    }
  }

  const tab = (value: Mode, label: string) => (
    <Link
      to="/auth"
      search={{ mode: value, ...(search.from ? { from: search.from } : {}), ...(search.to ? { to: search.to } : {}) }}
      replace
      aria-current={mode === value ? "page" : undefined}
      className={cn(
        "flex h-11 flex-1 items-center justify-center rounded-full text-sm font-bold",
        mode === value ? "bg-road text-primary-foreground" : "text-road hover:bg-road-tint",
      )}
    >
      {label}
    </Link>
  );

  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-yalla">
      <RoadBackground variant={mode} />
      <div className="relative z-10 mx-auto flex w-full max-w-md flex-1 flex-col gap-6 px-4 pb-36 pt-6">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3 bg-yalla">
          <Link to="/" className={buttonVariants({ variant: "ghost", size: "sm" })}>
            <ArrowLeft className="rtl:rotate-180" aria-hidden="true" />
            {t.auth.back}
          </Link>
          <YallaLogo className="h-8" />
        </div>
        <div className="flex justify-end"><LanguageSwitcher /></div>
        <div className="my-auto flex flex-col gap-5 rounded-[2rem] bg-card p-6">
          <nav aria-label={t.auth.switchLabel} className="flex gap-1 rounded-full border-2 border-road p-1">
            {tab("signup", t.auth.signUpTab)}
            {tab("login", t.auth.logInTab)}
          </nav>
          <header>
            <div className="mb-3 flex items-center gap-3 text-road" aria-hidden="true"><TrainFront className="size-5" /><Bus className="size-5" /><CarFront className="size-5" /></div>
            <h1 className="text-3xl font-extrabold text-road">{mode === "signup" ? t.auth.signUpTitle : t.auth.logInTitle}</h1>
            <p className="text-muted-foreground">{mode === "signup" ? t.auth.signUpSubtitle : t.auth.logInSubtitle}</p>
          </header>
          {search.expired && (
            <p role="alert" className="rounded-2xl bg-yalla px-4 py-3 font-bold text-ink">
              {t.auth.sessionExpired}
            </p>
          )}
          {USE_MOCK && <p className="text-sm text-muted-foreground">{t.auth.demoNote}</p>}
          {(
            <form onSubmit={(e) => void submit(e)} noValidate className="flex flex-col gap-4">
              {mode === "signup" && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <TextField label={t.auth.firstName} autoComplete="given-name" value={prenom} onChange={(e) => setPrenom(e.target.value)} {...(errors["prenom"] ? { error: i18n.t(errors["prenom"]) } : {})} />
                  <TextField label={t.auth.lastName} autoComplete="family-name" value={nom} onChange={(e) => setNom(e.target.value)} {...(errors["nom"] ? { error: i18n.t(errors["nom"]) } : {})} />
                </div>
              )}
              <TextField label={t.auth.email} type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} {...(errors["email"] ? { error: i18n.t(errors["email"]) } : {})} />
              {mode === "signup" && (
                <TextField
                  label={`${t.auth.phone} (${t.auth.optional})`}
                  type="tel"
                  inputMode="numeric"
                  autoComplete="tel"
                  value={telephone}
                  onChange={(e) => setTelephone(e.target.value)}
                  {...(errors["telephone"] ? { error: i18n.t(errors["telephone"]) } : {})}
                />
              )}
              <div className="relative">
                <TextField
                  label={t.auth.password}
                  type={show ? "text" : "password"}
                  autoComplete={mode === "signup" ? "new-password" : "current-password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="pe-12"
                  {...(errors["password"] ? { error: i18n.t(errors["password"]) } : mode === "signup" ? { hint: t.auth.passwordHint } : {})}
                />
                <Button
                  variant="ghost"
                  size="icon"
                  type="button"
                  onClick={() => setShow(!show)}
                  aria-label={show ? t.auth.hidePassword : t.auth.showPassword}
                  className="absolute end-3 top-[2.1rem] flex size-9 items-center justify-center rounded-full text-road hover:bg-road-tint"
                >
                  {show ? <EyeOff className="size-5" aria-hidden="true" /> : <Eye className="size-5" aria-hidden="true" />}
                </Button>
              </div>
              {formError && (
                <p role="alert" className="rounded-2xl bg-yalla-tint px-4 py-3 font-semibold text-ink">
                  {i18n.t(formError)}
                </p>
              )}
              <Button type="submit" size="lg" disabled={busy}>
                {mode === "signup" ? (busy ? t.auth.signingUp : t.auth.submitSignUp) : busy ? t.auth.loggingIn : t.auth.submitLogIn}
              </Button>
            </form>
          )}
        </div>
      </div>
    </main>
  );
}
