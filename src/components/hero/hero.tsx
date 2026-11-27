import { component$, useContext } from "@builder.io/qwik";
import { LocaleContext } from "../../i18n";
import { stickyTop } from "../../routes/layout";

/**
 * Store front: the first thing on the home page, above the catalog. A denim
 * panel (gold topstitch) with the store's line and two actions, beside a photo
 * of the shop floor; a short strip of what the store does underneath.
 * "Shop the store" scrolls to the catalog with the same offset logic the
 * category links use, so the sticky header never covers the first row.
 */
export const Hero = component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  return (
    <section class="sh-hero" aria-labelledby="sh-hero-title">
      <div class="sh-hero__panel">
        <img class="sh-hero__mark" src="/sh/stubbornly-different.png" alt="" width="2400" height="3000" aria-hidden="true" />
        <p class="sh-hero__place">Ottawa, Ontario</p>
        <h1 id="sh-hero-title" class="sh-hero__title">
          {fr ? "Vêtements de travail et chaussures de sécurité" : "Workwear and safety footwear"}
        </h1>
        <p class="sh-hero__lede">
          {fr
            ? "Des marques de confiance, des bottes certifiées CSA et la broderie faite sur place, sous le même toit."
            : "Trusted brands, CSA-certified boots and embroidery done in-house, all under one roof."}
        </p>
        <div class="sh-hero__actions">
          <a
            class="sh-hero__cta"
            href="/#catalog"
            onClick$={(e) => {
              e.preventDefault();
              const catalog = document.querySelector(".home-catalog");
              if (catalog) window.scrollTo({ top: catalog.getBoundingClientRect().top + window.scrollY - stickyTop() + 2, behavior: "smooth" });
            }}
          >
            {fr ? "Magasiner" : "Shop the store"}
          </a>
          <a class="sh-hero__phone" href="tel:+16132246804">613-224-6804</a>
        </div>
      </div>
      <picture class="sh-hero__photo">
        <source media="(max-width: 900px)" srcset="/sh/store-900.webp" />
        <img src="/sh/store-1600.webp" alt={fr ? "L’intérieur du magasin The Safety House" : "Inside The Safety House store"} width="1600" height="800" fetchPriority="high" decoding="async" />
      </picture>
      <ul class="sh-hero__strip">
        <li>
          <strong>{fr ? "Chaussures de sécurité CSA" : "CSA safety footwear"}</strong>
          <span>{fr ? "Essayez-les en magasin" : "Try them on in store"}</span>
        </li>
        <li>
          <strong>{fr ? "Broderie sur place" : "In-house embroidery"}</strong>
          <span>{fr ? "Votre logo, sur vos vêtements" : "Your logo, on your gear"}</span>
        </li>
        <li>
          <strong>{fr ? "Cartes-cadeaux" : "Gift cards"}</strong>
          <span>{fr ? "Utilisables au paiement" : "Redeem them at checkout"}</span>
        </li>
      </ul>
    </section>
  );
});
