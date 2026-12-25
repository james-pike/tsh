import { component$, useContext } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { allProducts, categoryLabel } from "../../routes/apparel/products";
import { CATEGORY_GROUPS, catSlug } from "../../lib/categories";
import { STORE } from "../info-page/info-page";

/**
 * The cells between the cover and the catalogue: the five collections as
 * photographs of the shop, and three things the store does. Counts come from
 * the product data, and the claims are the ones the cover already makes.
 */
const PHOTOS: Record<string, { src: string; pos: string }> = {
  "Workwear": { src: "/sh/store-2-1100.webp", pos: "50% 60%" },
  "Hi-Vis & FR": { src: "/sh/slide-fr-900.webp", pos: "82% 0%" },
  "Footwear": { src: "/sh/boots-1100.webp", pos: "50% 45%" },
  "Casual": { src: "/sh/store-900.webp", pos: "0% 100%" },
  "Safety Supplies": { src: "/sh/store-3-1100.webp", pos: "0% 55%" },
};

export const FeatureCells = component$(() => {
  const locale = useContext(LocaleContext).value;
  const fr = locale === "fr";
  const inShop = allProducts.filter((p) => (p as { portals?: string[] }).portals?.includes("gift"));
  const groups = CATEGORY_GROUPS.map((g) => ({
    key: g.key,
    slug: catSlug(g.key),
    label: categoryLabel(g.key, locale),
    count: inShop.filter((p) => g.cats.includes(p.category)).length,
    photo: PHOTOS[g.key],
  })).filter((g) => g.photo);

  const notes = [
    {
      id: "stitch",
      title: fr ? "Votre logo, brodé chez nous" : "Your logo, stitched in our shop",
      text: fr
        ? "Broderie et impression sur tout vêtement. La plupart des commandes d’équipe partent en cinq jours ouvrables."
        : "Embroidery and printing on any garment. Most crew orders ship in five business days.",
      link: fr ? "Demander une soumission" : "Ask for a quote",
      href: "/contact/",
    },
    {
      id: "ship",
      title: fr ? "En stock, expédié le jour même" : "In stock, shipped the same day",
      text: fr
        ? "Vêtements de travail, haute visibilité et ignifuges des marques reconnues sur les chantiers."
        : "Workwear, hi-vis and FR from the brands job sites trust.",
      link: fr ? "Voir la boutique" : "Shop everything",
      href: "/shop/",
    },
    {
      id: "visit",
      title: fr ? "Essayez-le en magasin" : "Try it on in the store",
      text: `${STORE.street}, ${STORE.city.split(",")[0]}. ${STORE.phone}`,
      link: fr ? "Adresse et heures" : "Address and hours",
      href: "/contact/",
    },
  ];

  return (
    <section class="sh-cells" aria-label={fr ? "Collections et services" : "Collections and services"}>
      {groups.map((g, i) => (
        <Link key={g.key} class={`sh-cell sh-cell--photo sh-cell--c${i}`} href={`/shop/#${g.slug}`}>
          <img src={g.photo.src} alt="" style={{ objectPosition: g.photo.pos }} width="1100" height="550" loading="lazy" decoding="async" />
          <span class="sh-cell__name">{g.label}</span>
          <span class="sh-cell__count">{g.count} {fr ? "modèles" : "styles"}</span>
        </Link>
      ))}
      {notes.map((n) => (
        <Link key={n.id} class={`sh-cell sh-cell--note sh-cell--${n.id}`} href={n.href}>
          <span class="sh-cell__title">{n.title}</span>
          <span class="sh-cell__text">{n.text}</span>
          <span class="sh-cell__link">{n.link}</span>
        </Link>
      ))}
    </section>
  );
});
