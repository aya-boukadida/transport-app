import en from "@/locales/en.json";
import fr from "@/locales/fr.json";
import ar from "@/locales/ar.json";

export function renderErrorPage(): string {
  return `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>${en.common.loadFailed}</title>
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <style>
      body { font: 15px/1.5 system-ui, -apple-system, sans-serif; background: #fafafa; color: #111; display: grid; place-items: center; min-height: 100vh; margin: 0; padding: 1.5rem; }
      .card { max-width: 28rem; width: 100%; text-align: center; padding: 2rem; }
      h1 { font-size: 1.25rem; margin: 0 0 0.5rem; }
      p { color: #4b5563; margin: 0 0 1.5rem; }
      .actions { display: flex; gap: 0.5rem; justify-content: center; flex-wrap: wrap; }
      a, button { padding: 0.5rem 1rem; border-radius: 0.375rem; font: inherit; cursor: pointer; text-decoration: none; border: 1px solid transparent; }
      .primary { background: #111; color: #fff; }
      .secondary { background: #fff; color: #111; border-color: #d1d5db; }
    </style>
  </head>
  <body>
    <div class="card">
      <h1>${en.common.loadFailed}</h1>
      <p>${en.common.loadFailedText}</p>
      <div class="actions">
        <button class="primary" onclick="location.reload()">${en.driver.retry}</button>
        <a class="secondary" href="/">${en.common.home}</a>
      </div>
    </div>
    <script>
      const translations = ${JSON.stringify({ en, fr, ar }).replace(/</g, "\\u003c")};
      let saved;
      try { saved = localStorage.getItem("yalla.language"); } catch {}
      const languages = [saved, ...navigator.languages].filter(Boolean).map(value => value.toLowerCase().split(/[-_]/)[0]);
      const language = languages.find(value => Object.hasOwn(translations, value)) || "en";
      const copy = translations[language];
      document.documentElement.lang = language;
      document.documentElement.dir = language === "ar" ? "rtl" : "ltr";
      document.title = copy.common.loadFailed;
      document.querySelector("h1").textContent = copy.common.loadFailed;
      document.querySelector("p").textContent = copy.common.loadFailedText;
      document.querySelector("button").textContent = copy.driver.retry;
      document.querySelector("a").textContent = copy.common.home;
    </script>
  </body>
</html>`;
}
