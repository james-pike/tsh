import { $, component$, useContext, useSignal, useStore, useTask$, useVisibleTask$ } from "@builder.io/qwik";
import { LocaleContext } from "../../i18n";

/**
 * Store-front hero: a port of the original Safety House landing carousel.
 * Full-height cover photos that cross-fade, a two-line headline (lead + gold
 * accent), long-form supporting copy, a shared product search, a per-slide
 * Safety House seal, a slide index on the right, and a brand row along the
 * bottom whose logos cross-dissolve slot by slot on every change. Auto-advances
 * every 7.5s (paused while hovering the brand row, and for reduced-motion
 * users); clicking the cover advances.
 */

type L = { en: string; fr: string };
type Slide = {
  img: string;
  alt: L;
  head: [L, L];
  sub: L;
  brands: string[];
  badge: string;
  search: L;
};

// Order: workwear → footwear → FR → embroidery (embroidery last).
const SLIDES: Slide[] = [
  {
    img: "workwear",
    alt: { en: "Inside The Safety House storefront in Nepean, Ontario", fr: "L’intérieur du magasin The Safety House à Nepean (Ontario)" },
    head: [{ en: "Rugged Workwear", fr: "Vêtements de travail" }, { en: "For All Trades", fr: "Pour tous les métiers" }],
    sub: {
      en: "Rugged workwear, hi-vis and FR from the brands job sites trust — in stock and shipped same day across the Ottawa Valley.",
      fr: "Vêtements de travail robustes, haute visibilité et ignifuges des marques de confiance — en stock et expédiés le jour même dans la vallée de l’Outaouais.",
    },
    brands: ["carhartt", "dickies", "blaklader", "bigbill", "toughduck", "rasco", "redkap", "pioneer", "cx2", "viking"],
    badge: "8",
    search: { en: "Search workwear, hi-vis, FR…", fr: "Rechercher vêtements de travail, haute visibilité, ignifuges…" },
  },
  {
    img: "footwear",
    alt: { en: "A shelf of CSA-certified safety work boots", fr: "Une étagère de bottes de sécurité certifiées CSA" },
    head: [{ en: "Safety Footwear", fr: "Chaussures de sécurité" }, { en: "Built to Protect", fr: "Faites pour protéger" }],
    sub: {
      en: "CSA-certified safety footwear fit for the job — steel toe, composite and met-guard, from the brands crews rely on.",
      fr: "Chaussures de sécurité certifiées CSA adaptées au travail — embout d’acier, composite et protège-métatarse, des marques auxquelles les équipes se fient.",
    },
    brands: ["timberland", "terra", "keen", "redwing", "blundstone", "baffin", "royer", "jbgoodhue", "canadawest", "irishsetter"],
    badge: "2",
    search: { en: "Search work boots, steel toe, CSA…", fr: "Rechercher bottes de travail, embout d’acier, CSA…" },
  },
  {
    img: "fr",
    alt: { en: "Arc-rated flame-resistant workwear and welding leathers", fr: "Vêtements ignifuges résistants aux arcs et cuirs de soudage" },
    head: [{ en: "Flame Resistant", fr: "Vêtements ignifuges" }, { en: "Built to Endure", fr: "Faits pour durer" }],
    sub: {
      en: "Arc-rated FR layers, coveralls and welding leathers — CAT 2 and up, from the brands that keep welding and utility crews protected.",
      fr: "Couches ignifuges résistantes aux arcs, combinaisons et cuirs de soudage — CAT 2 et plus, des marques qui protègent les équipes de soudage et de services publics.",
    },
    brands: ["rasco", "bigbill", "carhartt", "pioneer", "toughduck", "dickies", "blaklader", "redkap", "cx2", "viking"],
    badge: "3",
    search: { en: "Search FR, arc-rated, coveralls…", fr: "Rechercher ignifuges, résistants aux arcs, combinaisons…" },
  },
  {
    img: "embroidery",
    alt: { en: "In-house commercial embroidery machine stitching a garment", fr: "Une machine à broder commerciale en action, sur place" },
    head: [{ en: "Custom Decoration", fr: "Décoration sur mesure" }, { en: "Built for Crews", fr: "Pour les équipes" }],
    sub: {
      en: "Custom embroidery and screen print on any garment — left chest to full back. Most crew orders ship in five business days.",
      fr: "Broderie et sérigraphie sur mesure sur tout vêtement — de la poitrine au dos complet. La plupart des commandes d’équipe sont expédiées en cinq jours ouvrables.",
    },
    brands: ["carhartt", "dickies", "stormtech", "cx2", "pioneer", "bigbill", "blaklader", "redkap", "toughduck", "orangeriver"],
    badge: "9e",
    search: { en: "Search embroidery, screen print, crew gear…", fr: "Rechercher broderie, sérigraphie, équipement d’équipe…" },
  },
];

const BRAND_NAMES: Record<string, string> = {
  carhartt: "Carhartt", dickies: "Dickies", blaklader: "Blåkläder", bigbill: "Big Bill", toughduck: "Tough Duck", rasco: "Rasco",
  redkap: "Red Kap", pioneer: "Pioneer", cx2: "CX2", viking: "Viking", timberland: "Timberland PRO", terra: "Terra", keen: "Keen",
  redwing: "Red Wing", blundstone: "Blundstone", baffin: "Baffin", royer: "Royer", jbgoodhue: "JB Goodhue", canadawest: "Canada West",
  irishsetter: "Irish Setter", stormtech: "Stormtech", orangeriver: "Orange River", oberon: "Oberon", muck: "Muck",
};

const SLOTS = 7;
const INTERVAL = 7500;

/** One brand slot: two stacked layers swap so the outgoing logo fades and
    scales out while the incoming one settles in; `delay` ripples the row. */
const CrossfadeLogo = component$<{ brand: string; delay: number; align: "start" | "center" | "end" }>(({ brand, delay, align }) => {
  const s = useStore<{ a: string; b: string; front: "a" | "b" }>({ a: brand, b: brand, front: "a" });
  useTask$(({ track }) => {
    const next = track(() => brand);
    const cur = s.front === "a" ? s.a : s.b;
    if (next === cur) return;
    if (s.front === "a") { s.b = next; s.front = "b"; } else { s.a = next; s.front = "a"; }
  });
  const layer = (which: "a" | "b", key: string) => {
    const on = s.front === which;
    return (
      <img
        src={`/sh/brands/${key}.webp`}
        alt={on ? BRAND_NAMES[key] || key : ""}
        width="120"
        height="40"
        loading="lazy"
        class={`sh-xlogo sh-xlogo--${align}`}
        style={{
          opacity: on ? 1 : 0,
          scale: on ? "1" : "0.9",
          filter: on ? "blur(0)" : "blur(1px)",
          transitionDelay: `${delay}ms`,
        }}
      />
    );
  };
  return (
    <span class="sh-xslot" title={BRAND_NAMES[brand] || brand}>
      {layer("a", s.a)}
      {layer("b", s.b)}
    </span>
  );
});

export const Hero = component$(() => {
  const locale = useContext(LocaleContext);
  const lang = locale.value === "fr" ? "fr" : "en";
  const active = useSignal(0);
  const bgSlide = useSignal(0);
  const brandSlide = useSignal(0);
  const visible = useSignal(true);
  const searchOn = useSignal(false);
  const paused = useSignal(false);
  // Only the first slide's photo loads with the page; the rest once idle.
  const restReady = useSignal(false);

  const go = $((i: number) => {
    if (i === active.value) return;
    visible.value = false;
    bgSlide.value = i;
    brandSlide.value = i;
    setTimeout(() => {
      active.value = i;
      visible.value = true;
    }, 200);
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const ready = () => (restReady.value = true);
    if ("requestIdleCallback" in window) (window as any).requestIdleCallback(ready, { timeout: 2500 });
    else setTimeout(ready, 1200);
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const id = setInterval(() => {
      if (!paused.value && !document.hidden) go((active.value + 1) % SLIDES.length);
    }, INTERVAL);
    cleanup(() => clearInterval(id));
  });

  const fade = (delay: number) => ({
    opacity: visible.value ? 1 : 0,
    transition: visible.value ? `opacity 360ms ease ${delay}ms` : "opacity 170ms ease",
  });
  const s = SLIDES[active.value];

  return (
    <section
      class="sh-hero sh-xhero"
      aria-roledescription="carousel"
      aria-label={lang === "fr" ? "À la une" : "Featured"}
      onClick$={(e) => {
        if ((e.target as HTMLElement).closest("a, button, input, textarea, select, label, form")) return;
        go((active.value + 1) % SLIDES.length);
      }}
    >
      {SLIDES.map((sl, i) => (
        <picture key={sl.img} class="sh-xhero__bg" style={{ opacity: bgSlide.value === i ? 1 : 0 }}>
          {(i === 0 || restReady.value || bgSlide.value === i) && <source media="(max-width: 900px)" srcset={`/sh/slide-${sl.img}-900.webp`} />}
          <img
            src={i === 0 || restReady.value || bgSlide.value === i ? `/sh/slide-${sl.img}-1920.webp` : undefined}
            alt={bgSlide.value === i ? sl.alt[lang] : ""}
            width="1920"
            height="960"
            fetchPriority={i === 0 ? "high" : undefined}
            decoding="async"
          />
        </picture>
      ))}
      <div class="sh-xhero__grade" aria-hidden="true" />
      <div class="sh-xhero__tint" aria-hidden="true" />
      <div class="sh-xhero__wash-b" aria-hidden="true" />
      <div class="sh-xhero__wash-l" aria-hidden="true" />
      <div class="sh-xhero__vignette" aria-hidden="true" style={{ opacity: visible.value ? 0.35 : 0.8, transition: visible.value ? "opacity 520ms ease" : "opacity 190ms ease" }} />
      <div class="sh-xhero__grain" aria-hidden="true" />

      {/* Per-slide seal, top-right stamp. */}
      <div class="sh-xhero__seal" style={{ opacity: visible.value ? 0.9 : 0, transition: visible.value ? "opacity 340ms ease 80ms" : "opacity 160ms ease" }}>
        <img key={`seal-${active.value}`} src={`/sh/seals/${s.badge}.webp`} alt="" aria-hidden="true" width="260" height="260" />
      </div>

      <div class="sh-xhero__content">
        <div class="sh-xhero__copy">
          <h1 class="sh-xhero__title">
            <span style={fade(60)}>{s.head[0][lang]}</span>
            <span class="sh-xhero__accent" style={fade(110)}>{s.head[1][lang]}</span>
          </h1>
          <p class="sh-xhero__sub" style={fade(150)}>{s.sub[lang]}</p>
        </div>
        <form action="/" method="get" class="sh-xhero__search">
          <div class="sh-xhero__field">
            <input
              type="search"
              name="q"
              aria-label={lang === "fr" ? "Rechercher des produits" : "Search products"}
              onFocus$={() => (searchOn.value = true)}
              onBlur$={(_, el) => (searchOn.value = el.value.length > 0)}
            />
            <span class="sh-xhero__hint" aria-hidden="true" style={{ ...fade(190), opacity: visible.value && !searchOn.value ? 1 : 0 }}>
              {s.search[lang]}
            </span>
          </div>
          <button type="submit" class="sh-xhero__btn">{lang === "fr" ? "Rechercher" : "Search"}</button>
        </form>
      </div>

      {/* Slide index — TITLE — ◆ along the right margin. */}
      <div class="sh-xhero__index">
        {SLIDES.map((sl, i) => {
          const on = active.value === i;
          return (
            <button key={sl.img} type="button" class={`sh-xhero__idx ${on ? "is-on" : ""}`} aria-current={on ? "true" : "false"}
              aria-label={`${lang === "fr" ? "Diapositive" : "Show slide"} ${i + 1}: ${sl.head[0][lang]}`}
              onClick$={() => go(i)}>
              <span class="sh-xhero__idx-label">{sl.head[0][lang]}</span>
              <span class="sh-xhero__idx-rule"><span /></span>
              <span class="sh-xhero__idx-mark">{on ? "◆" : "◇"}</span>
            </button>
          );
        })}
      </div>

      {/* Brand row — seven slots cross-dissolving on every slide change. */}
      <div class="sh-xhero__brands" onMouseEnter$={() => (paused.value = true)} onMouseLeave$={() => (paused.value = false)}>
        {Array.from({ length: SLOTS }).map((_, slot) => (
          <CrossfadeLogo key={slot} brand={SLIDES[brandSlide.value].brands[slot]} delay={slot * 32} align={slot === 0 ? "start" : slot === SLOTS - 1 ? "end" : "center"} />
        ))}
      </div>
    </section>
  );
});
