import { LanguageSwitcher } from "@/components/yalla/language-switcher";
import { pageHead } from "@/lib/yalla/locale";
import { createFileRoute, Link } from "@tanstack/react-router";
import { YallaLogo } from "@/components/yalla/logo";
import { buttonVariants } from "@/components/ui/button";
import { useT } from "@/lib/yalla/i18n";
import { cn } from "@/lib/utils";
import { RoadBackground } from "@/components/yalla/road-background";

export const Route = createFileRoute("/")({
  head: () => pageHead("home"),
  component: Landing,
});

function Landing() {
  const t = useT();
  return (
    <main className="relative isolate flex min-h-screen flex-col overflow-hidden bg-yalla">
      <RoadBackground variant="home" />
      <div className="relative z-10 flex flex-wrap items-center justify-between gap-3 px-6 py-5">
        <YallaLogo className="h-9 bg-yalla sm:h-11" />
        <LanguageSwitcher />
      </div>
      <div className="relative z-10 mx-auto flex w-full max-w-4xl flex-col justify-center gap-6 px-6 pb-6 pt-6 sm:pt-10">
        <h1 className="max-w-3xl text-5xl font-black leading-[1.1] text-ink sm:text-8xl">{t.landing.headline}</h1>
        <p className="max-w-xl text-xl font-bold text-ink/80">{t.meta.description}</p>
        <div className="flex max-w-xl flex-col gap-3 sm:flex-row">
          <Link to="/auth" search={{ mode: "signup" }} className={cn(buttonVariants({ size: "lg" }), "shrink-0 sm:flex-1")}>{t.landing.signUp}</Link>
          <Link to="/auth" search={{ mode: "login" }} className={cn(buttonVariants({ size: "lg", variant: "white" }), "shrink-0 sm:flex-1")}>{t.landing.logIn}</Link>
        </div>
      </div>
      <div aria-hidden="true" className="h-64 shrink-0 sm:h-96" />
    </main>
  );
}
