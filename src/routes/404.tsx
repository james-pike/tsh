import { component$, useContext } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../i18n";
import { InfoPage } from "../components/info-page/info-page";

export default component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  return (
    <InfoPage
      title={fr ? "Page introuvable" : "Page not found"}
      lede={fr ? "Le lien est peut-être ancien, ou la page a été déplacée." : "The link may be old, or the page has moved."}
    >
      <div class="sh-404">
        <Link class="sh-gc__shop" href="/">{fr ? "Magasiner" : "Shop the store"}</Link>
        <Link class="sh-link" href="/contact/">{fr ? "Nous joindre" : "Contact us"}</Link>
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Page not found — The Safety House",
  meta: [{ name: "robots", content: "noindex" }],
};
