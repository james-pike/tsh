import { component$, useContext } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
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
          <svg class="sh-hero__icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 5h4v8l9 3a3 3 0 0 1 2 3v1H4zM4 17h16" /></svg><div>
          <strong>{fr ? "Chaussures de sécurité CSA" : "CSA safety footwear"}</strong>
          <span>{fr ? "Essayez-les en magasin" : "Try them on in store"}</span>
          </div>
        </li>
        <li>
          <svg class="sh-hero__icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.38 3.46 16 2a4 4 0 0 1-8 0L3.62 3.46a2 2 0 0 0-1.34 2.23l.58 3.47a1 1 0 0 0 .99.84H6v10c0 1.1.9 2 2 2h8a2 2 0 0 0 2-2V10h2.15a1 1 0 0 0 .99-.84l.58-3.47a2 2 0 0 0-1.34-2.23z" /></svg><div>
          <strong>{fr ? "Broderie sur place" : "In-house embroidery"}</strong>
          <span>{fr ? "Votre logo, sur vos vêtements" : "Your logo, on your gear"}</span>
          </div>
        </li>
        <li>
          <Link href="/gift-cards/" class="sh-hero__strip-link">
          <svg class="sh-hero__icon" width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="8" width="18" height="4" rx="1" /><path d="M12 8v13M19 12v7a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-7M7.5 8a2.5 2.5 0 0 1 0-5A4.8 8 0 0 1 12 8a4.8 8 0 0 1 4.5-5 2.5 2.5 0 0 1 0 5" /></svg><div>
          <strong>{fr ? "Cartes-cadeaux" : "Gift cards"}</strong>
          <span>{fr ? "Vérifier un solde" : "Check a balance"}</span>
          </div>
          </Link>
        </li>
      </ul>
    </section>
  );
});
