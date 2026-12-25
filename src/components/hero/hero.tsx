import { $, component$, useContext, useSignal, useStore, useTask$, useVisibleTask$ } from "@builder.io/qwik";
import { Link } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { catSlug } from "../../lib/categories";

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
  /** Colour of the headline's second word (defaults to gold). */
  accent?: string;
  /** Small badge above the headline. */
  eyebrow: L;
  sub: L;
  brands: string[];
  /** Seal stamp, top right (omit for none). */
  badge?: string;
  /** The slide's button: a collection to open, or a page to link to. */
  cta: L;
  cat?: string;
  href?: string;
};

// Order: workwear → footwear → FR → embroidery (embroidery last).
const SLIDES: Slide[] = [
  {
    img: "workwear",
    alt: { en: "Inside The Safety House storefront in Nepean, Ontario", fr: "L’intérieur du magasin The Safety House à Nepean (Ontario)" },
    eyebrow: { en: "Canada’s Safety Experts", fr: "Les experts canadiens en sécurité" },
    head: [{ en: "Rugged Workwear", fr: "Vêtements de travail" }, { en: "For All Trades", fr: "Pour tous les métiers" }],
    sub: {
      en: "Workwear, hi-vis and FR from the brands job sites trust. In stock, shipped same day.",
      fr: "Vêtements de travail, haute visibilité et ignifuges des marques de confiance. En stock, expédiés le jour même.",
    },
    brands: ["carhartt", "dickies", "blaklader", "bigbill", "toughduck", "rasco", "redkap", "pioneer", "cx2", "viking"],
    badge: "8",
    cta: { en: "Shop Workwear", fr: "Vêtements de travail" },
    cat: "Workwear",
  },
  {
    img: "footwear",
    alt: { en: "A shelf of CSA-certified safety work boots", fr: "Une étagère de bottes de sécurité certifiées CSA" },
    accent: "#ff8a2b",
    eyebrow: { en: "CSA-certified", fr: "Certifiées CSA" },
    head: [{ en: "Safety Footwear", fr: "Chaussures de sécurité" }, { en: "Built to Protect", fr: "Faites pour protéger" }],
    sub: {
      en: "CSA-certified steel toe, composite and met-guard safety boots.",
      fr: "Bottes de sécurité certifiées CSA à embout d’acier, composite ou protège-métatarse.",
    },
    brands: ["timberland", "terra", "keen", "redwing", "blundstone", "baffin", "royer", "jbgoodhue", "canadawest", "irishsetter"],
    badge: "2",
    cta: { en: "Shop Footwear", fr: "Chaussures" },
    cat: "Footwear",
  },
  {
    img: "fr",
    alt: { en: "Arc-rated flame-resistant workwear and welding leathers", fr: "Vêtements ignifuges résistants aux arcs et cuirs de soudage" },
    accent: "#d8f31c",
    eyebrow: { en: "CAT 2 arc-rated", fr: "CAT 2 résistant aux arcs" },
    head: [{ en: "Flame Resistant", fr: "Vêtements ignifuges" }, { en: "Built to Endure", fr: "Faits pour durer" }],
    sub: {
      en: "Arc-rated FR layers, coveralls and welding leathers, CAT 2 and up.",
      fr: "Couches ignifuges résistantes aux arcs, combinaisons et cuirs de soudage, CAT 2 et plus.",
    },
    brands: ["rasco", "bigbill", "carhartt", "pioneer", "toughduck", "dickies", "blaklader", "redkap", "cx2", "viking"],
    cta: { en: "Shop FR & Hi-Vis", fr: "Ignifuge et haute visibilité" },
    cat: "Hi-Vis & FR",
  },
  {
    img: "embroidery",
    alt: { en: "In-house commercial embroidery machine stitching a garment", fr: "Une machine à broder commerciale en action, sur place" },
    accent: "#5aa9e6",
    eyebrow: { en: "For Your Team", fr: "Pour votre équipe" },
    head: [{ en: "Custom Embroidery", fr: "Broderie sur mesure" }, { en: "Built for Crews", fr: "Pour les équipes" }],
    sub: {
      en: "Embroidery and printing on any garment. Most crew orders ship in five business days.",
      fr: "Broderie et impression sur tout vêtement. La plupart des commandes d’équipe partent en cinq jours ouvrables.",
    },
    brands: ["carhartt", "dickies", "stormtech", "cx2", "pioneer", "bigbill", "blaklader", "redkap", "toughduck", "orangeriver"],
    badge: "9e",
    cta: { en: "Our Embroidery", fr: "Notre broderie" },
    href: "/about/",
  },
];

const BRAND_NAMES: Record<string, string> = {
  carhartt: "Carhartt", dickies: "Dickies", blaklader: "Blåkläder", bigbill: "Big Bill", toughduck: "Tough Duck", rasco: "Rasco",
  redkap: "Red Kap", pioneer: "Pioneer", cx2: "CX2", viking: "Viking", timberland: "Timberland PRO", terra: "Terra", keen: "Keen",
  redwing: "Red Wing", blundstone: "Blundstone", baffin: "Baffin", royer: "Royer", jbgoodhue: "JB Goodhue", canadawest: "Canada West",
  irishsetter: "Irish Setter", stormtech: "Stormtech", orangeriver: "Orange River", oberon: "Oberon", muck: "Muck",
};

const SLOTS = 7;
const INTERVAL = 9500;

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
        loading="eager"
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
    }, 120);
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  // Phones: the category tab bar stays hidden until the products reach the
  // top of the screen (it is pinned under the header, so it would otherwise sit
  // over the cover photo the whole way down).
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const root = document.documentElement;
    let raf = 0;
    const update = () => {
      raf = 0;
      const catalog = document.querySelector(".home-catalog");
      const header = document.querySelector(".site-header");
      if (!catalog || !header) return;
      // The bar shows once the top of the products reaches the bottom of where
      // it pins, so it never lands on top of the "All products" row.
      const bar = document.querySelector(".home-catalog__header");
      const barH = bar && getComputedStyle(bar).position === "fixed" ? bar.getBoundingClientRect().height : 0;
      const here = catalog.getBoundingClientRect().top <= header.getBoundingClientRect().bottom + barH + 1;
      root.classList.toggle("sh-tabs-here", here);
    };
    const onScroll = () => { if (!raf) raf = requestAnimationFrame(update); };
    update();
    addEventListener("scroll", onScroll, { passive: true });
    addEventListener("resize", onScroll);
    cleanup(() => { removeEventListener("scroll", onScroll); removeEventListener("resize", onScroll); cancelAnimationFrame(raf); root.classList.remove("sh-tabs-here"); });
  });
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
    transition: visible.value ? `opacity 240ms ease ${Math.round(delay * 0.6)}ms` : "opacity 110ms ease",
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
          <img
            src={i === 0 || restReady.value || bgSlide.value === i ? `/sh/slide-${sl.img}-1440.webp` : undefined}
            srcset={i === 0 || restReady.value || bgSlide.value === i ? `/sh/slide-${sl.img}-900.webp 900w, /sh/slide-${sl.img}-1440.webp 1440w, /sh/slide-${sl.img}-1920.webp 1920w` : undefined}
            sizes="(min-width: 1600px) 1600px, 100vw"
            alt={bgSlide.value === i ? sl.alt[lang] : ""}
            width="1920"
            height="960"
            loading={i === 0 ? "eager" : "lazy"}
            fetchPriority={i === 0 ? "high" : "low"}
            decoding={i === 0 ? "sync" : "async"}
          />
        </picture>
      ))}
      <div class="sh-xhero__grade" aria-hidden="true" />
      <div class="sh-xhero__tint" aria-hidden="true" />
      <div class="sh-xhero__wash-b" aria-hidden="true" />
      <div class="sh-xhero__wash-l" aria-hidden="true" />
      <div class="sh-xhero__vignette" aria-hidden="true" style={{ opacity: visible.value ? 0.35 : 0.8, transition: visible.value ? "opacity 320ms ease" : "opacity 120ms ease" }} />
      <div class="sh-xhero__grain" aria-hidden="true" />

      {/* Per-slide seal, top-right stamp. */}
      {s.badge && <div class="sh-xhero__seal" style={{ opacity: visible.value ? 0.9 : 0, transition: visible.value ? "opacity 240ms ease 50ms" : "opacity 110ms ease" }}>
        <img key={`seal-${active.value}`} src={`/sh/seals/${s.badge}.webp`} alt="" aria-hidden="true" width="260" height="260" loading="eager" decoding="async" />
      </div>}

      <div class="sh-xhero__content">
        <div class="sh-xhero__copy">
          <p class="sh-xhero__badge" style={fade(20)}>{s.eyebrow[lang]}</p>
          <h1 class="sh-xhero__title">
            {(() => {
              // First word white, the rest in the brand gold.
              const t = s.head[0][lang];
              const i = t.indexOf(" ");
              return (
                <span style={fade(60)}>
                  {i === -1 ? t : <>{t.slice(0, i)} <span class="sh-xhero__accent" style={s.accent ? { color: s.accent } : undefined}>{t.slice(i + 1)}</span></>}
                </span>
              );
            })()}
          </h1>
          <p class="sh-xhero__sub" style={fade(150)}>{s.sub[lang]}</p>
        </div>
        <div class="sh-xhero__actions" style={fade(190)}>
          {s.cat ? (
            // Opens the shop page on the slide's category.
            <Link class="sh-xhero__cta" style={s.accent ? { background: s.accent } : undefined} href={`/shop/#${catSlug(s.cat)}`}>{s.cta[lang]}</Link>
          ) : (
            <Link class="sh-xhero__cta" style={s.accent ? { background: s.accent } : undefined} href={s.href!}>{s.cta[lang]}</Link>
          )}
        </div>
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
          <CrossfadeLogo key={slot} brand={SLIDES[brandSlide.value].brands[slot]} delay={slot * 20} align={slot === 0 ? "start" : slot === SLOTS - 1 ? "end" : "center"} />
        ))}
      </div>
    </section>
  );
});
