import { $, component$, useContext, useSignal, useVisibleTask$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { stickyTop } from "../../routes/layout";
import { catSlug } from "../../lib/categories";

type L = { en: string; fr: string };
type Slide = {
  img: string;
  alt: L;
  eyebrow: L;
  title: L;
  sub: L;
  cta: L;
  /** A category/group to open, or a page to link to. */
  cat?: string;
  href?: string;
  brands: string[];
};

const SLIDES: Slide[] = [
  {
    img: "workwear",
    alt: { en: "Inside The Safety House store in Nepean", fr: "L’intérieur du magasin The Safety House à Nepean" },
    eyebrow: { en: "Nepean, Ontario", fr: "Nepean (Ontario)" },
    title: { en: "Workwear", fr: "Vêtements de travail" },
    sub: {
      en: "Rugged workwear, hi-vis and FR from the brands job sites trust, in stock at our West Hunt Club store.",
      fr: "Vêtements robustes, haute visibilité et ignifuges des marques qui ont fait leurs preuves, en stock à notre magasin du chemin West Hunt Club.",
    },
    cta: { en: "Shop workwear", fr: "Vêtements de travail" },
    cat: "Workwear",
    brands: ["carhartt", "dickies", "blaklader", "bigbill", "toughduck", "redkap", "pioneer"],
  },
  {
    img: "footwear",
    alt: { en: "A wall of CSA-certified work boots", fr: "Un mur de bottes de travail certifiées CSA" },
    eyebrow: { en: "CSA-certified", fr: "Certifiées CSA" },
    title: { en: "Safety Footwear", fr: "Chaussures de sécurité" },
    sub: {
      en: "Steel toe, composite and met-guard boots from the brands crews rely on. Come in and try them on.",
      fr: "Embout d’acier, composite et protège-métatarse, des marques auxquelles les équipes se fient. Venez les essayer.",
    },
    cta: { en: "Shop footwear", fr: "Chaussures" },
    cat: "Footwear",
    brands: ["timberland", "terra", "keen", "redwing", "blundstone", "baffin", "royer"],
  },
  {
    img: "embroidery",
    alt: { en: "An embroidery machine stitching a garment", fr: "Une machine à broder en action" },
    eyebrow: { en: "Done in-house", fr: "Faite sur place" },
    title: { en: "Embroidery", fr: "Broderie" },
    sub: {
      en: "Embroidery and transfers on the gear you buy here, for companies, schools, teams and organisations.",
      fr: "Broderie et transferts sur les vêtements achetés ici, pour les entreprises, les écoles, les équipes et les organismes.",
    },
    cta: { en: "About our embroidery", fr: "Notre broderie" },
    href: "/about/",
    brands: ["stormtech", "cx2", "carhartt", "redkap", "dickies", "toughduck", "pioneer"],
  },
  {
    img: "fr",
    alt: { en: "Arc-rated flame-resistant workwear", fr: "Vêtements ignifuges résistants aux arcs électriques" },
    eyebrow: { en: "Arc-rated FR", fr: "Ignifuge, résistant aux arcs" },
    title: { en: "Flame Resistant", fr: "Vêtements ignifuges" },
    sub: {
      en: "FR layers and coveralls for welding, utility and electrical crews.",
      fr: "Couches et combinaisons ignifuges pour les soudeurs et les équipes de services publics et d’électricité.",
    },
    cta: { en: "Shop hi-vis & FR", fr: "Haute visibilité et ignifuge" },
    cat: "Hi-Vis & FR",
    brands: ["rasco", "bigbill", "oberon", "carhartt", "viking", "redkap", "pioneer"],
  },
];

const TILES: { img: string; title: L; sub: L; cat?: string; href?: string }[] = [
  { img: "/sh/boots-1100.webp", title: { en: "CSA safety footwear", fr: "Chaussures de sécurité CSA" }, sub: { en: "Try them on in store", fr: "Essayez-les en magasin" }, cat: "Footwear" },
  { img: "/sh/slide-fr-900.webp", title: { en: "Hi-vis & FR", fr: "Haute visibilité et ignifuge" }, sub: { en: "Be seen, stay protected", fr: "Visible et protégé" }, cat: "Hi-Vis & FR" },
  { img: "/sh/embroidery-1100.webp", title: { en: "In-house embroidery", fr: "Broderie sur place" }, sub: { en: "Your logo, on your gear", fr: "Votre logo, sur vos vêtements" }, href: "/about/" },
  { img: "/sh/store-3-1100.webp", title: { en: "Gift cards", fr: "Cartes-cadeaux" }, sub: { en: "Check a balance", fr: "Vérifier un solde" }, href: "/gift-cards/" },
];

const INTERVAL = 7000;
// The four photo tiles under the carousel; hidden for now (flip to show).
const SHOW_TILES = false;
// Logos drawn in white/light artwork sit on a dark chip instead of a paper one.
const LIGHT_LOGOS = new Set(["carhartt", "stormtech", "cx2"]);

/**
 * Store-front hero: a tall photo carousel (workwear, footwear, embroidery, FR)
 * that cross-fades every 7s (paused on hover/focus, when the tab is hidden, and
 * for reduced-motion users), then four photo tiles linking into the store.
 */
export const Hero = component$(() => {
  const locale = useContext(LocaleContext);
  const lang = locale.value === "fr" ? "fr" : "en";
  const active = useSignal(0);
  const paused = useSignal(false);
  // Only the first slide's photo loads with the page; the rest are fetched once
  // the page is idle, ahead of their turn.
  const restReady = useSignal(false);
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(() => {
    const go = () => (restReady.value = true);
    if ("requestIdleCallback" in window) (window as any).requestIdleCallback(go, { timeout: 2500 });
    else setTimeout(go, 1200);
  });

  const openCat = $((cat: string) => {
    window.dispatchEvent(new CustomEvent("select-category", { detail: cat }));
    const catalog = document.querySelector(".home-catalog");
    if (catalog) window.scrollTo({ top: catalog.getBoundingClientRect().top + window.scrollY - stickyTop() + 2, behavior: "smooth" });
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    track(() => paused.value);
    track(() => active.value);
    if (paused.value || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setTimeout(() => {
      if (!document.hidden) active.value = (active.value + 1) % SLIDES.length;
    }, INTERVAL);
    cleanup(() => clearTimeout(id));
  });

  const s = SLIDES[active.value];
  return (
    <section class="sh-hero" aria-roledescription="carousel" aria-label={lang === "fr" ? "À la une" : "Featured"}>
      <div
        class="sh-hero__stage"
        onMouseEnter$={() => (paused.value = true)}
        onMouseLeave$={() => (paused.value = false)}
        onFocusIn$={() => (paused.value = true)}
        onFocusOut$={() => (paused.value = false)}
        tabIndex={0}
        onKeyDown$={(e) => {
          if (e.key === "ArrowRight") active.value = (active.value + 1) % SLIDES.length;
          else if (e.key === "ArrowLeft") active.value = (active.value - 1 + SLIDES.length) % SLIDES.length;
        }}
        onClick$={(e) => {
          // Click the photo to advance; links, buttons and the dots keep their own job.
          if ((e.target as HTMLElement).closest("a, button")) return;
          active.value = (active.value + 1) % SLIDES.length;
        }}
      >
        {SLIDES.map((sl, i) => (
          <picture key={sl.img} class={`sh-hero__slide ${i === active.value ? "is-active" : ""}`}>
            {(i === 0 || restReady.value || i === active.value) && <source media="(max-width: 900px)" srcset={`/sh/slide-${sl.img}-900.webp`} />}
            <img
              src={i === 0 || restReady.value || i === active.value ? `/sh/slide-${sl.img}-1920.webp` : undefined}
              alt={i === active.value ? sl.alt[lang] : ""}
              width="1920"
              height="960"
              loading={i === 0 ? "eager" : "lazy"}
              fetchPriority={i === 0 ? "high" : "auto"}
              decoding="async"
            />
          </picture>
        ))}
        <div class="sh-hero__grade" aria-hidden="true" />
        <div class="sh-hero__shade" aria-hidden="true" />

        <div class="sh-hero__content" key={active.value}>
          <p class="sh-hero__place">{s.eyebrow[lang]}</p>
          <h1 class="sh-hero__title">{s.title[lang]}</h1>
          <p class="sh-hero__lede">{s.sub[lang]}</p>
          <div class="sh-hero__actions">
            {s.cat ? (
              <a class="sh-hero__cta" href={`/#${catSlug(s.cat)}`} onClick$={(e) => { e.preventDefault(); openCat(s.cat!); }}>
                {s.cta[lang]}
              </a>
            ) : (
              <Link class="sh-hero__cta" href={s.href!}>{s.cta[lang]}</Link>
            )}
          </div>
        </div>

        {/* Slide index (desktop): each slide's name, a rule and a diamond; the
            active rule fills as the slide's timer runs. */}
        <ul class="sh-hero__index" aria-label={lang === "fr" ? "Diapositives" : "Slides"}>
          {SLIDES.map((sl, i) => (
            <li key={sl.img}>
              <button
                type="button"
                class={`sh-hero__index-item ${i === active.value ? "is-active" : ""} ${paused.value ? "is-paused" : ""}`}
                aria-current={i === active.value ? "true" : undefined}
                onClick$={() => (active.value = i)}
              >
                <span class="sh-hero__index-label">{sl.title[lang]}</span>
                <span class="sh-hero__index-rule" aria-hidden="true" />
                <span class="sh-hero__index-mark" aria-hidden="true">{i === active.value ? "◆" : "◇"}</span>
              </button>
            </li>
          ))}
        </ul>

        <div class="sh-hero__foot">
          <ul class="sh-hero__brands" aria-label={lang === "fr" ? "Marques offertes" : "Brands we carry"}>
            {s.brands.map((b) => (
              <li key={`${active.value}-${b}`} class={LIGHT_LOGOS.has(b) ? "is-light" : ""}><img src={`/sh/brands/${b}.webp`} alt={b} height="40" loading="lazy" decoding="async" /></li>
            ))}
          </ul>
          <div class="sh-hero__dots" role="tablist" aria-label={lang === "fr" ? "Diapositives" : "Slides"}>
            {SLIDES.map((sl, i) => (
              <button
                key={sl.img}
                type="button"
                role="tab"
                aria-selected={i === active.value}
                aria-label={sl.title[lang]}
                class={`sh-hero__dot ${i === active.value ? "is-active" : ""} ${paused.value ? "is-paused" : ""}`}
                onClick$={() => (active.value = i)}
              />
            ))}
          </div>
        </div>
      </div>

      {SHOW_TILES && <ul class="sh-hero__strip">
        {TILES.map((tile) => (
          <li key={tile.img}>
            {tile.cat ? (
              <a class="sh-tile" href={`/#${catSlug(tile.cat)}`} onClick$={(e) => { e.preventDefault(); openCat(tile.cat!); }}>
                <img class="sh-tile__img" src={tile.img} alt="" width="1100" height="550" loading="lazy" decoding="async" />
                <span class="sh-tile__text"><strong>{tile.title[lang]}</strong><span>{tile.sub[lang]}</span></span>
              </a>
            ) : (
              <Link class="sh-tile" href={tile.href!}>
                <img class="sh-tile__img" src={tile.img} alt="" width="1100" height="550" loading="lazy" decoding="async" />
                <span class="sh-tile__text"><strong>{tile.title[lang]}</strong><span>{tile.sub[lang]}</span></span>
              </Link>
            )}
          </li>
        ))}
      </ul>}
    </section>
  );
});
