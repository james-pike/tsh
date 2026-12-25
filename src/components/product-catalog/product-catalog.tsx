import { component$, useSignal, useComputed$, useContext, $, useTask$, useVisibleTask$, useOnDocument, Slot } from "@builder.io/qwik";
import { Link, useLocation, useNavigate } from "@builder.io/qwik-city";
import { LocaleContext, t } from "../../i18n";
import { allProducts, categoryLabel, colorName } from "../../routes/apparel/products";
import { GIFT_CATEGORIES, CATEGORY_ICONS, CATEGORY_GROUPS, catsFor, groupOf, catSlug } from "../../lib/categories";
import type { Product } from "../../routes/apparel/products";
import { sizeGroups, sortColorsWhiteLast } from "../../routes/apparel/utils";
import { stickyTop } from "../../routes/layout";
import { SecondaryBarContext } from "../../context/secondary-bar";
import { inStore } from "../../lib/lineup";
import { SpacingPanel } from "../spacing-panel/spacing-panel";

// Category list + glyphs live in a shared leaf module so the shell's menu drawer
// uses the exact same source (see src/lib/categories.ts). Re-exported here for
// any consumer that still imports them from the catalog.
export { GIFT_CATEGORIES, CATEGORY_ICONS };

// Card colour preview: resolve a colour to the gallery image that depicts it,
// using the same name→filename rule the PDP applies (see product-detail's
// imgNorm), so multi-image-per-colour SKUs — e.g. the FootJoy / Travis Mathew
// polos that carry front + side + back per colour — pick the right photo rather
// than a positional imgs[i] guess. Falls back to the primary image.
const CARD_IMG_NAME_ALIAS: Record<string, string> = {
  "#ca7988": "heatherscooter",
  "#1e40af": "royal",
};
const cardImgNorm = (color: string) =>
  (CARD_IMG_NAME_ALIAS[color.toLowerCase()] ?? colorName(color, "en"))
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
// True when image `src` depicts the colour with normalised name `norm`. Plain
// substring match, except an image that belongs to a LONGER sibling colour whose
// name contains this one ("Black" vs "Black Heather") is not claimed by the
// shorter name.
export function imgMatchesColor(src: string, norm: string, allNorms: string[]): boolean {
  const n = src.toLowerCase().replace(/[^a-z0-9]/g, "");
  if (!n.includes(norm)) return false;
  return !allNorms.some((o) => o.length > norm.length && o.includes(norm) && n.includes(o));
}
export function imageForColor(item: Product, color: string): string {
  const imgs = (item.imgs && item.imgs.length ? item.imgs : [item.img]) as string[];
  const norm = cardImgNorm(color);
  if (norm) {
    const allNorms = item.colors.map(cardImgNorm);
    const hit = imgs.find((src) => imgMatchesColor(src, norm, allNorms));
    if (hit) return hit;
  }
  return item.img;
}

// Canonical swatch DISPLAY order, independent of which colour is the default
// image: neutrals first (black, navy, greys), then blues, greens, warm/unique
// colours, and white always last. Keeps the swatch row consistent even when a
// product defaults to a less-common colour (e.g. Roasted Cashew) — the default
// only drives the card image, never the swatch order.
const SWATCH_PRIORITY = [
  "black",
  "navy",
  "charcoal", "graphite", "storm", "microchip", "grey", "gray", "silver",
  "indigo", "eclipse", "copen", "royal", "cobalt", "sapphire", "teal", "sky", "blue",
  "forest", "balsam", "olive", "sage", "green",
  "khaki", "sand", "tan", "brown", "cashew", "camel",
  "cardinal", "scooter", "red", "orange", "pink", "mauve", "purple", "yellow", "gold",
];
function swatchRank(color: string): number {
  const name = (color.startsWith("#") ? colorName(color, "en") : color).toLowerCase();
  if (name.includes("white")) return 9999;
  for (let i = 0; i < SWATCH_PRIORITY.length; i++) {
    if (name.includes(SWATCH_PRIORITY[i])) return i;
  }
  return SWATCH_PRIORITY.length; // unknown colours: after the knowns, before white
}
export function swatchOrder(colors: readonly string[]): string[] {
  return [...colors]
    .map((c, i) => [c, i] as const)
    .sort((a, b) => swatchRank(a[0]) - swatchRank(b[0]) || a[1] - b[1])
    .map(([c]) => c);
}

// Colors hidden from catalog-card swatches (still visible on product detail page).
const CARD_HIDDEN_COLORS = new Set(["#c0392b", "#1e40af", "#6b3fa0"]);

// Search matcher for name/sku/category, with a simple plural fallback so
// "jackets" still hits "Jacket" (names are singular).
function matchesQuery(p: Product, q: string): boolean {
  const hay = `${p.name} ${p.sku} ${p.category}`.toLowerCase();
  if (hay.includes(q)) return true;
  return q.length > 3 && q.endsWith("s") && hay.includes(q.slice(0, -1));
}

// Return the category of the FIRST product that matches the search, so its tab
// can be highlighted as active. "All" if nothing
// matches or the query is empty.
function categoryForQuery(query: string, products: Product[]): string {
  const q = query.trim().toLowerCase();
  if (!q) return "All";
  const match = products.find((p) => matchesQuery(p, q));
  return match ? match.category : "All";
}

// ---- Filter-sidebar facets (desktop) ----
// The data has no explicit gender/fit field, so derive it from the name.
// Check "women"/"ladies" first: "women's" contains "men's" as a substring.
export function genderOf(p: Product): string {
  const n = p.name.toLowerCase();
  if (/\bwomen['’]?s?\b|ladies/.test(n)) return "Women";
  if (/\bmen['’]?s?\b/.test(n)) return "Men";
  return "Unisex";
}
const GENDER_ORDER = ["Men", "Women", "Unisex"];
// Letter sizes in range order; products store ranges like "S - 4XL".
const SIZE_ORDER = ["XS", "S", "M", "L", "XL", "2XL", "3XL", "4XL", "5XL"];
function sizeSpanOf(p: Product): string[] {
  const parts = p.sizes.split("-").map((s) => s.trim().toUpperCase().replace(/^(LADIES|UK)\s+/, ""));
  const a = SIZE_ORDER.indexOf(parts[0]);
  const b = SIZE_ORDER.indexOf(parts[1] ?? parts[0]);
  if (a !== -1 && b !== -1) return SIZE_ORDER.slice(a, b + 1);
  // Footwear ranges are numeric ("6 - 10", "UK 5 - 13"): enumerate whole sizes.
  // Suffixed ranges like "28 - 46 waist" parse as NaN and stay excluded.
  const lo = Number(parts[0]);
  const hi = Number(parts[1] ?? parts[0]);
  if (Number.isInteger(lo) && Number.isInteger(hi) && lo <= hi) {
    return Array.from({ length: hi - lo + 1 }, (_, i) => String(lo + i));
  }
  return [];
}
// Sizes for facets/filtering. Falls back to a "One Size" chip when the size
// string doesn't parse into a range — so one-size categories (hats, accessories)
// still show a Size filter group rather than an empty sidebar.
function sizesOf(p: Product): string[] {
  const s = sizeSpanOf(p);
  if (s.length) return s;
  return p.sizes === "One Size" ? ["One Size"] : [];
}
// Shorter titles shown on the catalog card only (product page = full DB name).
export const CARD_TITLE: Record<string, string> = {
  "MN-49": "Nike Club Fleece Sleeve Swoosh Hoodie", // Nike Club Fleece … Pullover Hoodie
};

// Cards: the brand is shown on its own small line above the title,
// so it's taken out of the card title ("Nike Club …" -> "Club …"). Matches the
// brand as written in the name ("North Face" for The North Face).
export function stripBrand(title: string, brand: string | null): string {
  if (!brand) return title;
  const names = [brand, brand.replace(/^The\s+/i, "")];
  for (const n of names) {
    const re = new RegExp(`(^|\\s)${n.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}(\\s|$)`, "i");
    if (re.test(title)) return title.replace(re, " ").replace(/\s+/g, " ").trim();
  }
  return title;
}

// #<category> hash -> category name (e.g. "#fleece" selects the Fleece tab).
const HASH_TO_CAT: Record<string, string> = Object.fromEntries(
  [...GIFT_CATEGORIES.filter((c) => c !== "All"), ...CATEGORY_GROUPS.map((g) => g.key)].map((c) => [catSlug(c), c]),
);

// Brands carried, in sidebar display order. A brand must be listed here to show
// up as a filter (the facet list is BRAND_LIST ∩ brands-present).
const BRAND_LIST = [
  // Clothing brands first...
  "Puma", "Adidas", "Atlas", "Carhartt", "Coal Harbour", "Columbia", "Core365", "Flexfit", "FootJoy", "Gildan",
  "Herschel", "Nike", "The North Face", "Pioneer", "Ergodyne", "Bulwark", "Terra", "Helly Hansen", "Timberland Pro", "Keen", "Ansell", "MSA", "Travis Mathew", "Trimark", "Under Armour",
  // ...then non-clothing brands (bags, golf, towels, tech, headwear).
  "Nexgen", "Nomad", "Srixon", "Titleist", "Tranzip", "Cap America",
  // Yeti (drinkware/coolers) and 2 Buds (earbuds) pinned last per request.
  "Yeti", "2 Buds",
];
// Brand overrides for products whose brand isn't in the display name (identified
// from the product spec). Everything else is matched by name against BRAND_LIST.
const BRAND_BY_SKU: Record<string, string> = {
  "MN-54": "The North Face", // titled "North Face AIM …" (no "The")
  "MN-55": "The North Face",
};
// Price bands for the sidebar filter. A price belongs to exactly one band.
const PRICE_BANDS = [
  { id: "u50", max: 50, en: "Under $50", fr: "Moins de 50 $" },
  { id: "50", max: 100, en: "$50 to $99", fr: "50 $ à 99 $" },
  { id: "100", max: 150, en: "$100 to $149", fr: "100 $ à 149 $" },
  { id: "150", max: Infinity, en: "$150 and up", fr: "150 $ et plus" },
];
const bandOf = (price: number) => PRICE_BANDS.find((b) => price < b.max)!.id;
export function brandOf(p: Product): string | null {
  if (BRAND_BY_SKU[p.sku]) return BRAND_BY_SKU[p.sku];
  const n = p.name.toLowerCase();
  for (const b of BRAND_LIST) if (n.includes(b.toLowerCase())) return b;
  return null;
}
// Scroll the product grid up so it pins just below the sticky tab bar, so the
// first results aren't hidden under it. Used by the category tabs and by search
// (auto-position).
function scrollProductsBelowBar() {
  const isDesktop = window.innerWidth > 1024;
  const headerH = stickyTop();
  if (isDesktop) {
    const grid = document.querySelector('.home-catalog .apparel-grid');
    // The grid must clear BOTH sticky bars: the site header and the category
    // tab bar pinned beneath it. Offsetting only past the site header tucked
    // the first product row behind the tab bar on every tab switch.
    // MEASURED, not hardcoded: these heights are set in CSS and have changed
    // more than once. A stale constant here doesn't fail loudly — it just
    // parks the grid a few px under the tab bar, which reads as the bar
    // getting shorter on every tab switch.
    // Pin the grid to the tab bar's REAL pinned bottom = its own resolved `top`
    // plus its height. The bar pins at var(--wt-header-pin) - 1px on the home
    // route (a 1px seam overlap with the header), which is 1px ABOVE stickyTop()
    // (the header's bottom edge). Reconstructing barsBottom from stickyTop()
    // overshot by that 1px, landing the scroll a hair short of the pin — so the
    // bar un-stuck a fraction on every tab click (the visible desktop shift).
    // Reading the bar's own top absorbs the seam no matter how it's set.
    const bar = document.querySelector('.home-catalog__header') as HTMLElement | null;
    const barPin = bar ? (parseFloat(getComputedStyle(bar).top) || headerH) : headerH;
    const barsBottom = barPin + (bar?.offsetHeight ?? 50);
    const gridTop = grid ? grid.getBoundingClientRect().top + window.scrollY - barsBottom : 0;
    const needsScrollUp = gridTop < window.scrollY;
    window.scrollTo({ top: gridTop, behavior: needsScrollUp ? 'instant' : 'smooth' });
  } else {
    const catalog = document.querySelector('.home-catalog');
    const catalogTop = catalog ? catalog.getBoundingClientRect().top + window.scrollY : 0;
    // No extra offset — land exactly at the catalog's pinned top so there's no
    // few-px downward shift versus the initial (unscrolled) position.
    const stickyPos = catalogTop - headerH;
    window.scrollTo({ top: stickyPos, behavior: 'instant' });
  }
}

// Cards in the first visible rows are fetched eagerly so the first screen isn't
// waiting on the lazy loader (which, on a slower production network, makes those
// images visibly pop into their reserved squares one-by-one). 8 covers ~2 rows
// on the desktop grid and ~4 rows on a 2-up phone. Everything past this still
// lazy-loads on scroll — the "All" tab is 80+ products, and eager-loading all of
// them would mean 80+ requests / megabytes of photos on first paint.
const EAGER_CARDS = 8;
const BRANDS_SHOWN = 6;

const ProductCard = component$<{ item: Product; sku: string; index: number }>(({ item, sku, index }) => {
  const locale = useContext(LocaleContext);
  const eager = index < EAGER_CARDS;

  const nav = useNavigate();
  // Card-level colour preview: clicking a swatch swaps the card image to that
  // colour's photo (matched by name) without leaving the gallery, and the picked
  // colour rides along to the PDP via ?c= so it opens on the same colour.
  const activeImg = useSignal(item.img);
  const activeColor = useSignal("");
  const goToPdp = $(() =>
    nav(`/${sku}/${activeColor.value ? `?c=${encodeURIComponent(activeColor.value)}` : ""}`),
  );
  // Warm the browser cache and fully decode a colour's photo BEFORE it's shown,
  // so the first swap doesn't flash a half-painted image (after that the HTTP
  // cache makes every swap instant). The <picture> serves the .webp sibling, so
  // that's what we preload. Called on hover to pre-warm, and awaited on click so
  // the visible image only changes once the new one is ready to paint.
  const preload = $((src: string) => {
    const im = new Image();
    im.src = src.replace(/\.(jpe?g|png)$/i, ".webp");
    return im.decode().catch(() => {});
  });

  // Fit-to-one-line: keep the title at its full size, but scale it down just
  // enough to avoid wrapping to a second line. If it still can't fit even at the
  // floor, fall back to wrapping rather than clipping.
  const nameRef = useSignal<HTMLElement>();
  // Colour name shown while hovering a swatch (multi-colour cards) — mirrors the
  // single-colour name that shows permanently on one-swatch cards.
  const hoverColorName = useSignal("");
  // The clicked swatch's colour name stays shown (not only on hover).
  const pickedColorName = useSignal("");
  // The swatch / size row is always one line. When the colour name (shown on
  // hover or after a pick) leaves no room, the gender word ("Men's"/"Women's")
  // gives way first, then the sizes too. 0 = all shown, 1 = no gender, 2 = no
  // gender or sizes.
  const rowRef = useSignal<HTMLElement>();
  const squeeze = useSignal(0);
  // Measure AFTER the name re-renders (track it), with everything shown again.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track, cleanup }) => {
    const name = track(() => hoverColorName.value || pickedColorName.value);
    const row = rowRef.value;
    if (!row) return;
    // The row clips sideways (so letter tails aren't cut), which makes its
    // scrollWidth unreliable: compare the children's edges with the row's.
    const overflows = () => {
      const box = row.getBoundingClientRect();
      return [...row.children].some((k) => {
        const r = (k as HTMLElement).getBoundingClientRect();
        return r.width > 0 && (r.right > box.right + 0.5 || r.left < box.left - 0.5);
      });
    };
    const measure = () => {
      row.classList.remove("product-card__color-size-row--s1", "product-card__color-size-row--s2");
      let level = 0;
      if (overflows()) {
        level = 1;
        row.classList.add("product-card__color-size-row--s1");
        // The sizes only give way to a colour name, never on their own.
        if (name && overflows()) level = 2;
        row.classList.remove("product-card__color-size-row--s1");
      }
      // Apply directly as well: an unchanged level triggers no re-render.
      if (level) row.classList.add(`product-card__color-size-row--s${level}`);
      squeeze.value = level;
    };
    let raf = requestAnimationFrame(() => { raf = requestAnimationFrame(measure); });
    cleanup(() => cancelAnimationFrame(raf));
  });
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const el = nameRef.value;
    if (!el) return;
    // Every title is the same text size; it is never shrunk to fit. A title
    // too long for its line first gets a slightly wider row (into the card's
    // side padding), then tighter letter spacing, then ends in an ellipsis.
    const fit = () => {
      el.style.fontSize = "";
      el.style.letterSpacing = "";
      el.style.whiteSpace = "nowrap";
      el.style.overflow = "hidden";
      el.style.textOverflow = "ellipsis";
      const row = el.parentElement;
      row?.classList.remove("product-card__name-row--wide");
      if (el.scrollWidth > el.clientWidth + 0.5) row?.classList.add("product-card__name-row--wide");
      // Still too long: tighten the letter spacing until it fits (up to
      // ~0.14em, enough for the longest current title). The text size itself
      // never changes; the ellipsis is only a last resort beyond that.
      if (el.scrollWidth > el.clientWidth + 0.5) {
        const ls0 = parseFloat(getComputedStyle(el).letterSpacing) || 0;
        const floor = ls0 - parseFloat(getComputedStyle(el).fontSize) * 0.14;
        let ls = ls0;
        while (el.scrollWidth > el.clientWidth + 0.5 && ls > floor) {
          ls -= 0.1;
          el.style.letterSpacing = `${ls}px`;
        }
      }
    };
    // Measure only after the grid has laid out and web fonts have loaded —
    // measuring too early reports no overflow and the title stays wrapped.
    const run = () => requestAnimationFrame(() => requestAnimationFrame(fit));
    run();
    if ((document as any).fonts?.ready) (document as any).fonts.ready.then(run);
    window.addEventListener("resize", run);
    cleanup(() => window.removeEventListener("resize", run));
  });

  const allColors = item.colors || [];
  const shownColors = allColors.filter((c) => !CARD_HIDDEN_COLORS.has(c));
  const visibleColors = sortColorsWhiteLast(shownColors.length ? shownColors : allColors);
  const singleColorName =
    visibleColors.length === 1
      ? (visibleColors[0].startsWith("#") ? colorName(visibleColors[0], locale.value) : visibleColors[0])
      : null;
  // The product name is authored in English, so strip the trailing "- Colour"
  // using the ENGLISH label — singleColorName may be localized (e.g. French),
  // which wouldn't match the English suffix and left the colour on the title.
  const singleColorEn =
    visibleColors.length === 1
      ? (visibleColors[0].startsWith("#") ? colorName(visibleColors[0], "en") : visibleColors[0])
      : null;
  // Title: drop the model code, the gender prefix, and — when there's a single
  // colour — the trailing "- Colour" (it's shown beside the swatch instead).
  let displayName = item.name.replace(/#\S+/g, "").replace(/^(men|women|ladies|unisex)['’]?s?\s+/i, "");
  if (singleColorEn) {
    displayName = displayName.replace(new RegExp(`\\s*[-–]\\s*${singleColorEn.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`, "i"), "");
  }
  displayName = displayName.trim();
  // Shorter catalog-card titles for a few long names (the product
  // page keeps the full name).
  if (CARD_TITLE[item.sku]) displayName = CARD_TITLE[item.sku];
  const cardBrand = brandOf(item);
  if (cardBrand) displayName = stripBrand(displayName, cardBrand);

  return (
    <div
      role="link"
      tabIndex={0}
      style={{ cursor: "pointer" }}
      class="product-card product-card-link"
      onClick$={goToPdp}
      onKeyDown$={(e) => { if (e.key === "Enter") goToPdp(); }}
    >
      <div class="product-card__image">
        {cardBrand && <span class="product-card__brand">{cardBrand}</span>}
        {/* Price as a chip in the photo's bottom-right corner, the brand's twin. */}
        <span class="product-card__pricechip">${(Number(item.price) || 0) % 1 === 0 ? Number(item.price) || 0 : (Number(item.price) || 0).toFixed(2)}</span>
        {/* Bound to the activeImg signal so a swatch click swaps the src in
            place (a nested component wouldn't react to the signal change). */}
        <picture>
          {activeImg.value.replace(/\.(jpe?g|png)$/i, ".webp") !== activeImg.value && (
            <source srcset={activeImg.value.replace(/\.(jpe?g|png)$/i, ".webp")} type="image/webp" />
          )}
          <img
            src={activeImg.value}
            alt={item.name}
            width={440}
            height={440}
            loading={eager ? "eager" : "lazy"}
            fetchPriority={index < 4 ? "high" : "auto"}
            decoding="async"
          />
        </picture>
      </div>
      <div class="product-card__info">
        <div class="product-card__name-row">
          <div class="product-card__name" ref={nameRef}>
            {(() => {
              const g = genderOf(item);
              // Desktop-only gender prefix on the title (CSS hides it below 1025
              // and hides the sizes-row gender span above it). Mobile/tablet keep
              // the gender in the sizes row exactly as before.
              return g === "Men" || g === "Women" ? (
                <span class="product-card__name-gender">{t(g === "Men" ? "gender.mens" : "gender.womens", locale.value)} </span>
              ) : null;
            })()}
            <span class="product-card__name-text">{displayName}</span>
            <span class="product-card__name-code">{(item.name.match(/#\S+/) || [''])[0]}</span>
          </div>
          <div class="product-card__price-group">
            {(() => {
              const p = Number(item.price) || 0;
              const dollars = Math.floor(p);
              const cents = Math.round((p - dollars) * 100).toString().padStart(2, "0");
              return (
                <div class="product-card__price">
                  ${dollars}
                  {cents !== "00" && (
                    <span class="product-card__price-cents">.{cents}</span>
                  )}
                </div>
              );
            })()}
          </div>
        </div>
        <div ref={rowRef} class={`product-card__color-size-row product-card__color-size-row--oneline${squeeze.value ? ` product-card__color-size-row--s${squeeze.value}` : ""}`}>
          {(() => {
            const all = item.colors || [];
            // Show the SKU's actual colours as swatches (no declutter filter) so
            // a 7-colour SKU like the UA polo shows a full row, in the canonical
            // swatch order (neutrals first, white last) regardless of default.
            const visible = swatchOrder(all);
            // Cap the swatches at 5; beyond that a "+N" chip stands in for the
            // rest, so a product with many colours doesn't spill a long row of
            // dots across the card (e.g. UA polo → 5 dots + "+2").
            const MAX_DOTS = 5;
            let dots = visible.slice(0, MAX_DOTS);
            // Keep white visible: if the cap cut it off, show it as the last dot
            // (replacing the 5th other colour) instead of hiding it in the "+N".
            const white = visible.find((c) => c.toLowerCase() === "#ffffff");
            if (white && !dots.includes(white)) dots = [...visible.slice(0, MAX_DOTS - 1), white];
            const extra = all.length - dots.length;
            return visible.length > 0 ? (
              <div class="product-card__colors">
                {dots.map((c) => (
                  <span
                    key={c}
                    class={`product-card__color-dot${c.toLowerCase() === "#ffffff" ? " product-card__color-dot--white" : ""}${activeColor.value === c ? " active" : ""}`}
                    style={{ background: c }}
                    role="button"
                    aria-label={c.startsWith("#") ? colorName(c, locale.value) : c}
                    // Declarative stop: Qwik runs onClick$ lazily/async, so an
                    // imperative e.stopPropagation() fires AFTER the native click
                    // has already bubbled to the card's goToPdp (navigates in the
                    // prod build). This attribute stops propagation synchronously
                    // during the native event, so the swatch only swaps the image.
                    stoppropagation:click
                    onMouseEnter$={() => {
                      hoverColorName.value = c.startsWith("#") ? colorName(c, locale.value) : c;
                      // Warm the colour's catalog photo the card will show.
                      preload(imageForColor(item, c));
                    }}
                    onMouseLeave$={() => { hoverColorName.value = ""; }}
                    onClick$={async (e) => {
                      e.stopPropagation();
                      const src = imageForColor(item, c);
                      activeColor.value = c; // immediate: swatch highlight
                      pickedColorName.value = c.startsWith("#") ? colorName(c, locale.value) : c;
                      // Decode before swapping so the image paints at once. Capped
                      // so a slow/uncached decode can't block the swap.
                      await Promise.race([preload(src), new Promise((r) => setTimeout(r, 400))]);
                      activeImg.value = src;
                    }}
                  />
                ))}
                {extra > 0 && (
                  <span class="product-card__color-more" aria-label="More colours">+</span>
                )}
                {(hoverColorName.value || singleColorName || pickedColorName.value) && (
                  <span class={`product-card__color-name${singleColorName ? "" : " product-card__color-name--overlay"}`}>{hoverColorName.value || singleColorName || pickedColorName.value}</span>
                )}
              </div>
            ) : <span />;
          })()}
          {(() => {
            const g = genderOf(item);
            return g === "Men" || g === "Women" ? <span class="product-card__gender">{t(g === "Men" ? "gender.mens" : "gender.womens", locale.value)}</span> : null;
          })()}
          {/* Fits shown beside each other on one line — regular plus any extra
              variant (Tall/Short) the SKU carries. The " / " separator between
              lines comes from CSS (.product-card__sizes-line + …::before). */}
          <span class="product-card__sizes">
            {(item.sizes === "One Size" ? [t("modal.onesize", locale.value)] : sizeGroups(item.sizes)).map((g) => (
              <span key={g} class="product-card__sizes-line">{g}</span>
            ))}
          </span>
          {/* Colour names as text. Hidden in every mode but desktop Catalog,
              where the wide horizontal card leaves the bottom-right corner
              empty and swatches would be lost against the small thumbnail. */}
          {(() => {
            const all = item.colors || [];
            const shown = all.filter((c) => !CARD_HIDDEN_COLORS.has(c));
            const visible = sortColorsWhiteLast(shown.length ? shown : all);
            if (!visible.length) return null;
            // List up to 4 colour names; if there are more, a ", +N" indicator
            // stands in for the rest rather than a truncated run-on list.
            const MAX_NAMES = 4;
            const names = visible
              .slice(0, MAX_NAMES)
              .map((c) => (c.startsWith("#") ? colorName(c, locale.value) : c));
            const extra = visible.length - MAX_NAMES;
            return (
              <span class="product-card__colors-text">
                {names.join(", ")}{extra > 0 ? `, +${extra}` : ""}
              </span>
            );
          })()}
          {/* Desktop: the price sits in this row's bottom-right
              corner (CSS hides the title-row price there and shows this one). */}
          {(() => {
            const p = Number(item.price) || 0;
            const dollars = Math.floor(p);
            const cents = Math.round((p - dollars) * 100).toString().padStart(2, "0");
            return (
              <span class="product-card__price-bottom">
                <span class="product-card__price">
                  ${dollars}
                  {cents !== "00" && <span class="product-card__price-cents">.{cents}</span>}
                </span>
              </span>
            );
          })()}
        </div>
      </div>
    </div>
  );
});

export const ProductCatalog = component$<{ class?: string }>(({ "class": cls }) => {
  const locale = useContext(LocaleContext);
  const loc = useLocation();
  const nav = useNavigate();
  // On a product route (/<sku>/) the shared shell shows the routed product
  // detail (<Slot/>) in the main column instead of the grid. The catalog is "/";
  // any deeper path under this (shop) layout is a product page. The sidebar +
  // header stay mounted, so there is no shift between the catalog and PDP.
  const isPdp = useComputed$(() => !["", "/shop"].includes(loc.url.pathname.replace(/\/+$/, "")));
  // On a product page, clicking the empty page margins / gutters around the detail
  // panel (any of the structural background layers, never the header/panel/links)
  // returns to the catalog. A document listener is used because a per-element
  // handler on the huge section doesn't fire reliably in Qwik's dev delegation.
  useOnDocument(
    "click",
    $((ev: Event) => {
      // A filter menu in the bar closes when the click lands outside it.
      document.querySelectorAll<HTMLDetailsElement>(".sh-fmenu[open]").forEach((d) => {
        if (!d.contains(ev.target as Node)) d.open = false;
      });
    }),
  );
  useOnDocument(
    "click",
    $((ev: Event) => {
      if (!isPdp.value) return;
      const tg = ev.target as HTMLElement | null;
      if (!tg || !tg.classList) return;
      const bg = ["home-catalog", "home-catalog__inner", "home-catalog__pdp-main", "apparel-catalog", "apparel-page", "dot-pattern"];
      if (bg.some((c) => tg.classList.contains(c))) nav("/shop/");
    }),
  );
  // Tab/search state is owned by the shell (SecondaryBarContext) so the unified
  // secondary bar and this catalog stay in lockstep. These are the same signals,
  // just provided one level up — every read/write below is unchanged.
  const { activeCat, searchQuery, searchOpen, visibleCategories: publishedCats } = useContext(SecondaryBarContext);
  // Price bands picked in the sidebar, and how many products per row the bar's switch asks for.
  const priceBands = useSignal<string[]>([]);
  const gridCols = useSignal<2 | 4 | 5 | 6>(5);
  // The product on a product page, for the bar above it that says where it sits.
  const pdpItem = useComputed$(() => {
    if (!isPdp.value) return undefined;
    const seg = loc.url.pathname.split("/").filter(Boolean)[0]?.toLowerCase();
    return allProducts.find((p) => p.sku.toLowerCase() === seg);
  });
  // Mobile tab strip: true once scrolled to the end (flips the chevron cue).
  const tabsAtEnd = useSignal(false);
  // Center the active category tab in the scrollable strip. The double rAF
  // waits out the render that applies the .active class after a signal change.
  const centerActiveTab = $(() => {
    requestAnimationFrame(() => requestAnimationFrame(() => {
      document
        .querySelector(".home-catalog__tabs .apparel-titlebar__tab.active")
        ?.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
    }));
  });

  const baseProducts = useComputed$(() => {
    // Only the DB products in the store (portals ∋ "gift"), grouped by the tab
    // order (Fleece, Jackets, Polos, Bags); within a category the DB sort_order
    // (the order the lineup was supplied in) is kept.
    const rank = (c: string) => {
      const i = GIFT_CATEGORIES.indexOf(c);
      return i === -1 ? GIFT_CATEGORIES.length : i;
    };
    const ordered = allProducts
      .filter((p) => inStore(p as { portals?: string[] }))
      .sort((a, b) => rank(a.category) - rank(b.category));
    // For now: swap the green Club Fleece pullover hoodie (MN-49) with the
    // women's North Face AIM jacket (MN-55) in the "All" grid.
    const i = ordered.findIndex((p) => p.sku === "MN-49");
    const j = ordered.findIndex((p) => p.sku === "MN-55");
    if (i !== -1 && j !== -1) [ordered[i], ordered[j]] = [ordered[j], ordered[i]];
    return ordered;
  });

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const applyHash = () => {
      const hash = window.location.hash.replace("#", "");
      if (hash && HASH_TO_CAT[hash]) {
        activeCat.value = HASH_TO_CAT[hash];
        history.replaceState(null, "", window.location.pathname);
        centerActiveTab();
      }
    };
    const onSelectCategory = (e: Event) => {
      const cat = (e as CustomEvent).detail;
      if (cat) {
        activeCat.value = cat;
        searchQuery.value = "";
        centerActiveTab();
      }
    };
    // The phone search input lives in the site header (layout.tsx); it relays
    // keystrokes here via this event. Mirrors the desktop input: live filter +
    // highlight the tab of the first matching result.
    const onExternalSearch = (e: Event) => {
      const q = ((e as CustomEvent).detail ?? "") as string;
      searchQuery.value = q;
      activeCat.value = categoryForQuery(q, baseProducts.value);
      // Reposition the catalog under the tabs on every keystroke so results stay
      // at the right scroll height while search is active. Safe now that the
      // header is pinned to the visual viewport during search.
      if (q.trim()) scrollProductsBelowBar();
    };
    // Opening the search (header icon) scrolls the catalog up so the sticky tab
    // bar pins under the header and products sit right below the search bar —
    // important on the home/hero route where search may be opened from the
    // hero cover before the catalog has scrolled into its sticky position.
    const onSearchOpen = () => {
      // Only needed when search is opened from ABOVE the catalog (e.g. the hero
      // cover): scroll down so the sticky tab bar pins under the header. If the
      // catalog is already scrolled into its sticky position, do nothing —
      // re-scrolling while the keyboard opens leaves a gap above the tabs.
      const catalog = document.querySelector(".home-catalog") as HTMLElement | null;
      if (!catalog) return;
      const headerH = window.innerWidth < 601 ? 64 : window.innerWidth <= 1024 ? 67 : 66;
      const stickyPos = catalog.getBoundingClientRect().top + window.scrollY - headerH;
      // Only scroll for a MEANINGFUL gap (the hero case). The hardcoded headerH
      // drifts a few px from the catalog's real pinned top, so the old +2 fudge
      // and 1px threshold nudged the page ~5px on every open on /apparel/, where
      // the strip is already pinned. An 8px threshold absorbs that drift; the
      // genuine hero reposition is far larger and still fires.
      if (window.scrollY < stickyPos - 8) {
        requestAnimationFrame(() => requestAnimationFrame(() => window.scrollTo({ top: stickyPos, behavior: "instant" })));
      }
    };
    // Header search Enter: the committed query's tab may be off-screen in the
    // scrollable strip — center it now (live keystrokes deliberately don't).
    const onSearchCommit = () => { centerActiveTab(); };
    // A search relayed from another route (e.g. the header search on a product
    // page) arrives as ?q=. Apply it once on mount, then strip it from the URL
    // so a later refresh doesn't re-pin the filter.
    const applyQuery = () => {
      const q = new URLSearchParams(window.location.search).get("q");
      if (q) {
        searchQuery.value = q;
        activeCat.value = categoryForQuery(q, baseProducts.value);
        history.replaceState(null, "", window.location.pathname);
        centerActiveTab();
        scrollProductsBelowBar();
      }
    };
    applyHash();
    applyQuery();
    window.addEventListener("hashchange", applyHash);
    window.addEventListener("select-category", onSelectCategory);
    window.addEventListener("apparel-search", onExternalSearch);
    window.addEventListener("apparel-search-commit", onSearchCommit);
    window.addEventListener("apparel-search-open", onSearchOpen);
    cleanup(() => {
      window.removeEventListener("hashchange", applyHash);
      window.removeEventListener("select-category", onSelectCategory);
      window.removeEventListener("apparel-search", onExternalSearch);
      window.removeEventListener("apparel-search-commit", onSearchCommit);
      window.removeEventListener("apparel-search-open", onSearchOpen);
    });
  });

  // This component also renders the PDP route (see `isPdp`), so navigating back
  // from a product to /#<category> does NOT remount it: the mount-time applyHash()
  // above runs only once, and no `hashchange` fires on a path change — so the
  // breadcrumb's category was ignored and the grid stayed on "All" (with the
  // active pill stuck on the All tab). Apply the hash REACTIVELY by tracking the
  // location, so every SPA navigation that lands on the grid with a #category hash
  // selects and highlights exactly that category. Guarded to a #category hash, so
  // normal grid/search navigation never triggers it.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const hash = track(() => loc.url.hash).replace("#", "");
    if (hash && HASH_TO_CAT[hash]) {
      activeCat.value = HASH_TO_CAT[hash];
      history.replaceState(null, "", loc.url.pathname);
      centerActiveTab();
    }
  });

  const doSearch = $(async (query: string) => {
    if (query.trim()) {
      activeCat.value = categoryForQuery(query, baseProducts.value);
      searchQuery.value = query.trim();
      // On a product page the grid isn't shown, so a committed search must go
      // back to the catalog to display results (otherwise it appears to hang).
      if (isPdp.value) {
        await nav("/shop/");
        return;
      }
      scrollProductsBelowBar();
      // Committed search: bring the highlighted category's tab into view.
      centerActiveTab();
    } else {
      searchQuery.value = "";
    }
  });

  // Publish the store's category list to the shell (SecondaryBarContext) so
  // the menu drawer's links stay in lockstep with the tab bar, with no second
  // hand-maintained list to fall out of sync.
  useTask$(() => {
    publishedCats.value = GIFT_CATEGORIES;
  });

  // SKU count per category (from the unfiltered base set) for the sidebar
  // count pills; "All" is the total.
  const categoryCounts = useComputed$(() => {
    const counts: Record<string, number> = { All: baseProducts.value.length };
    for (const p of baseProducts.value) counts[p.category] = (counts[p.category] ?? 0) + 1;
    for (const g of CATEGORY_GROUPS) counts[g.key] = g.cats.reduce((n, c) => n + (counts[c] ?? 0), 0);
    return counts;
  });

  // Select a category from the desktop sidebar nav (no tab-strip centering — the
  // vertical list is always fully visible). Mirrors the horizontal tab onClick.
  const selectCat = $(async (cat: string) => {
    window.dispatchEvent(new CustomEvent("apparel-search-clear"));
    searchOpen.value = false;
    searchQuery.value = "";
    if (isPdp.value) {
      // On a product page the grid isn't shown. Go to the catalog filtered to
      // this category — ProductCatalog stays mounted (shared shell), so setting
      // activeCat here carries the selection over to the grid.
      activeCat.value = cat;
      await nav("/shop/");
      // The home page opens with the store-front hero; a category pick should
      // land on the products, so jump past it once the grid has rendered.
      requestAnimationFrame(() => requestAnimationFrame(() => {
        const catalog = document.querySelector(".home-catalog");
        if (catalog) window.scrollTo({ top: catalog.getBoundingClientRect().top + window.scrollY - stickyTop() + 2, behavior: "instant" });
      }));
      return;
    }
    if (activeCat.value === cat) {
      const g = groupOf(cat);
      activeCat.value = g && g.key !== cat && g.cats.length > 1 ? g.key : "All";
      scrollProductsBelowBar();
      return;
    }
    activeCat.value = cat;
    scrollProductsBelowBar();
  });

  // Sidebar filters, tagged with the category they were set for — switching
  // category makes them stale (ignored) without needing a reset hook.
  const filters = useSignal<{ cat: string; genders: string[]; sizes: string[]; brands: string[] }>(
    { cat: "All", genders: [], sizes: [], brands: [] },
  );
  const effFilters = useComputed$(() =>
    filters.value.cat === activeCat.value
      ? filters.value
      : { cat: activeCat.value, genders: [], sizes: [], brands: [] },
  );
  // Facet options offered by the sidebar, from the selected category's
  // products (pre-filter, so picking one option doesn't hide its siblings).
  const facetOptions = useComputed$(() => {
    const inCat = activeCat.value === "All"
      ? baseProducts.value
      : baseProducts.value.filter((p) => (catsFor(activeCat.value) ?? []).includes(p.category));
    const genders = new Set(inCat.map(genderOf));
    const sizes = new Set(inCat.flatMap((p) => sizesOf(p)));
    const brands = new Set(inCat.map(brandOf).filter(Boolean) as string[]);
    const bands = new Set(inCat.map((p) => bandOf(p.price)));
    // Letter sizes first (in range order), then numeric shoe sizes ascending.
    const shoeSizes = [...sizes]
      .filter((s) => !SIZE_ORDER.includes(s))
      .sort((x, y) => Number(x) - Number(y));
    return {
      // No "Unisex" option under Fit (Men / Women only).
      genders: GENDER_ORDER.filter((g) => g !== "Unisex" && genders.has(g)),
      sizes: [...SIZE_ORDER.filter((s) => sizes.has(s)), ...shoeSizes],
      // Brands listed alphabetically.
      brands: BRAND_LIST.filter((b) => brands.has(b)).sort((a, b) => a.localeCompare(b)),
      bands: PRICE_BANDS.filter((b) => bands.has(b.id)),
    };
  });

  const filtered = useComputed$(() => {
    const products = baseProducts.value;
    const f = effFilters.value;
    const applyFacets = (list: Product[]) => {
      let out = list;
      if (f.genders.length) out = out.filter((p) => f.genders.includes(genderOf(p)));
      if (f.sizes.length) out = out.filter((p) => sizesOf(p).some((s) => f.sizes.includes(s)));
      if (f.brands.length) out = out.filter((p) => f.brands.includes(brandOf(p) || ""));
      if (priceBands.value.length) out = out.filter((p) => priceBands.value.includes(bandOf(p.price)));
      return out;
    };

    if (searchQuery.value) {
      const q = searchQuery.value.toLowerCase();
      return applyFacets(products.filter((p) => matchesQuery(p, q)));
    }

    if (activeCat.value !== "All") {
      const cats = catsFor(activeCat.value) ?? [];
      return applyFacets(products.filter((p) => cats.includes(p.category)));
    }

    return applyFacets(products);
  });

  // Sort control in the results bar. "featured" keeps the store's own order.
  // Brand facet: first few brands, the rest behind "Show all".
  const showAllBrands = useSignal(false);
  const sortKey = useSignal<"featured" | "price-asc" | "price-desc" | "name">("featured");
  const sorted = useComputed$(() => {
    const list = filtered.value.slice();
    switch (sortKey.value) {
      case "price-asc": return list.sort((a, b) => a.price - b.price);
      case "price-desc": return list.sort((a, b) => b.price - a.price);
      case "name": return list.sort((a, b) => stripBrand(a.name, brandOf(a)).localeCompare(stripBrand(b.name, brandOf(b))));
      default:
        // Featured, "All": products with real photography first, placeholders after.
        if (activeCat.value === "All" && !searchQuery.value) {
          const ph = (p: Product) => (p.img.startsWith("/sh/ph/") ? 1 : 0);
          return list.sort((a, b) => ph(a) - ph(b));
        }
        return list;
    }
  });


  return (
    <section class={`home-catalog ${cls || ""}`}>
      <div class="home-catalog__inner">
        <div class={`home-catalog__header ${tabsAtEnd.value ? "home-catalog__header--tabs-end" : ""}`}>
          <h2 class="home-catalog__title">{t("nav.milestone", locale.value)}</h2>
          {/* Catalog/list view mode removed — the gallery grid only. */}
          <div class="home-catalog__sidebar-search">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            <input
              type="text"
              class="apparel-titlebar__search-input"
              placeholder=""
              aria-label="Search apparel"
              value={searchQuery.value}
              onInput$={(_, el) => { searchQuery.value = el.value; if (!isPdp.value) activeCat.value = categoryForQuery(el.value, baseProducts.value); }}
              onKeyDown$={(e) => { if (e.key === "Enter") doSearch(searchQuery.value); }}
              onBlur$={() => doSearch(searchQuery.value)}
            />
          </div>
          <div
            class="home-catalog__tabs"
            onScroll$={(_, el) => {
              tabsAtEnd.value = el.scrollLeft + el.clientWidth >= el.scrollWidth - 4;
            }}
          >
            {["All", ...CATEGORY_GROUPS.map((g) => g.key)].map((cat) => (
              <button
                key={cat}
                class={`apparel-titlebar__tab ${activeCat.value === cat || (cat !== "All" && groupOf(activeCat.value)?.key === cat) ? "active" : ""}`}
                onClick$={(_, el) => {
                  // Center the tapped tab in the scrollable strip so an
                  // edge tap reveals the neighboring categories (no-op when
                  // the strip doesn't overflow, e.g. desktop).
                  el.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
                  // Changing category clears + exits the search (header + tab bar).
                  window.dispatchEvent(new CustomEvent("apparel-search-clear"));
                  searchOpen.value = false;
                  if (activeCat.value === cat) { activeCat.value = "All"; searchQuery.value = ""; scrollProductsBelowBar(); return; }
                  activeCat.value = cat;
                  searchQuery.value = "";
                  scrollProductsBelowBar();
                }}
              >
                <span class="apparel-titlebar__tab-icon" dangerouslySetInnerHTML={CATEGORY_ICONS[cat]} />
                {cat === "All" ? t("apparel.all", locale.value) : (
                  <>
                    {/* Short (mobile), tablet and full (desktop) labels; CSS shows one. */}
                    <span class="apparel-titlebar__tab-short">{categoryLabel(cat, locale.value)}</span>
                    <span class="apparel-titlebar__tab-tablet">{categoryLabel(cat, locale.value)}</span>
                    <span class="apparel-titlebar__tab-full">{categoryLabel(cat, locale.value)}</span>
                  </>
                )}
              </button>
            ))}
          </div>
          <div class="home-catalog__right">
            <div class="apparel-titlebar__search home-catalog__search-desktop">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              <input
                type="text"
                class="apparel-titlebar__search-input"
                placeholder=""
                aria-label="Search apparel"
                value={searchQuery.value}
                onInput$={(_, el) => { searchQuery.value = el.value; if (!isPdp.value) activeCat.value = categoryForQuery(el.value, baseProducts.value); }}
                onKeyDown$={(e) => { if (e.key === "Enter") doSearch(searchQuery.value); }}
                onBlur$={() => doSearch(searchQuery.value)}
              />
            </div>
            {/* Tablet column-count toggle. The mobile/tablet search input now
                lives in the site header (see layout.tsx) so it no longer
                crowds the category tab strip. */}
            {/* Tablet list/catalog view toggle removed — gallery grid only. */}
            {/* Tablet: search icon opens a field over the tab bar, so search no
                longer needs a slot in the site header. */}
            <button class="apparel-titlebar__action apparel-titlebar__action--tabbar-search" aria-label="Search" onClick$={() => (searchOpen.value = true)}>
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
            </button>
          </div>
          {searchOpen.value && (
            <div class="home-catalog__tabbar-search">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              <input
                type="text"
                class="apparel-titlebar__search-input"
                placeholder=""
                aria-label="Search apparel"
                value={searchQuery.value}
                onInput$={(_, el) => { searchQuery.value = el.value; if (!isPdp.value) activeCat.value = categoryForQuery(el.value, baseProducts.value); }}
                onKeyDown$={(e) => { if (e.key === "Enter") doSearch(searchQuery.value); if (e.key === "Escape") { searchQuery.value = ""; searchOpen.value = false; } }}
              />
              <button class="home-catalog__tabbar-search-close" aria-label="Close search" onClick$={() => { doSearch(searchQuery.value); searchOpen.value = false; }}>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
              </button>
            </div>
          )}
          {/* Mobile/tablet: the white stroke cut across the sign at the tab
              bar's bottom edge, matching the one under the header bar. Both of
              this element's pseudos are taken by the scroll cue, so the stroke
              needs its own node. */}
          <span class="home-catalog__seam" aria-hidden="true" />
        </div>
        <aside
          class={`home-catalog__filters${isPdp.value ? " home-catalog__filters--pdp-back" : ""}`}
          aria-label="Filter products"
          onClick$={() => {
            // On a product page the sidebar has no grid to filter, so any click
            // in it returns to the catalog (SPA nav keeps the shell mounted).
            if (isPdp.value) nav("/shop/");
          }}
        >
          {/* Desktop category nav — the collection titles moved out of the
              horizontal tab strip into a vertical sidebar list (sm-style), each
              with a SKU count pill. The tab strip stays for mobile/tablet. */}
          <nav class="home-catalog__catnav" aria-label="Collections">
            <div class="home-catalog__catnav-head">
              <div class="home-catalog__catnav-title">{"Collections"}</div>
            </div>
            <button
              class={`home-catalog__catnav-item ${activeCat.value === "All" ? "active" : ""}`}
              onClick$={() => selectCat("All")}
            >
              <span class="home-catalog__catnav-icon" dangerouslySetInnerHTML={CATEGORY_ICONS["All"]} />
              <span class="home-catalog__catnav-label">{t("apparel.all", locale.value)}</span>
              <span class="home-catalog__catnav-count">{categoryCounts.value["All"] ?? 0}</span>
            </button>
            {CATEGORY_GROUPS.map((g) => {
              const open = g.cats.length > 1 && (activeCat.value === g.key || g.cats.includes(activeCat.value));
              return (
                <div key={g.key} class={`sh-catgroup ${open ? "sh-catgroup--open" : ""}`}>
                  <button
                    class={`home-catalog__catnav-item sh-catgroup__head ${activeCat.value === g.key ? "active" : ""} ${g.cats.includes(activeCat.value) ? "sh-catgroup__head--within" : ""}`}
                    aria-expanded={g.cats.length > 1 ? open : undefined}
                    onClick$={() => selectCat(g.key)}
                  >
                    <span class="home-catalog__catnav-icon" dangerouslySetInnerHTML={CATEGORY_ICONS[g.key]} />
                    <span class="home-catalog__catnav-label">{categoryLabel(g.key, locale.value)}</span>
                    <span class="home-catalog__catnav-count">{categoryCounts.value[g.key] ?? 0}</span>
                  </button>
                  {open && g.cats.map((cat) => (
                    <button
                      key={cat}
                      class={`home-catalog__catnav-item sh-catgroup__item ${activeCat.value === cat ? "active" : ""}`}
                      onClick$={() => selectCat(cat)}
                    >
                      <span class="home-catalog__catnav-label">{categoryLabel(cat, locale.value)}</span>
                      <span class="home-catalog__catnav-count">{categoryCounts.value[cat] ?? 0}</span>
                    </button>
                  ))}
                </div>
              );
            })}
          </nav>
          {!isPdp.value && facetOptions.value.genders.length >= 1 && (
            <div class="home-catalog__filter-group">
              <div class="home-catalog__filter-title">{t("filter.fit", locale.value)}</div>
              {facetOptions.value.genders.map((g) => (
                <button
                  key={g}
                  class={`home-catalog__filter-opt ${effFilters.value.genders.includes(g) ? "active" : ""}`}
                  onClick$={() => {
                    const f = effFilters.value;
                    filters.value = {
                      ...f,
                      genders: f.genders.includes(g) ? f.genders.filter((x) => x !== g) : [...f.genders, g],
                    };
                    scrollProductsBelowBar();
                  }}
                >
                  <span class="home-catalog__filter-check" />
                  {t(`fit.${g.toLowerCase()}` as any, locale.value)}
                </button>
              ))}
            </div>
          )}
          {!isPdp.value && facetOptions.value.brands.length >= 1 && (
            <div class="home-catalog__filter-group">
              <div class="home-catalog__filter-title">{t("filter.brand", locale.value)}</div>
              {facetOptions.value.brands.filter((b, i) => showAllBrands.value || i < BRANDS_SHOWN || effFilters.value.brands.includes(b)).map((b) => (
                <button
                  key={b}
                  class={`home-catalog__filter-opt ${effFilters.value.brands.includes(b) ? "active" : ""}`}
                  onClick$={() => {
                    const f = effFilters.value;
                    filters.value = {
                      ...f,
                      brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b],
                    };
                    scrollProductsBelowBar();
                  }}
                >
                  <span class="home-catalog__filter-check" />
                  {b}
                </button>
              ))}
              {facetOptions.value.brands.length > BRANDS_SHOWN && (
                <button type="button" class="sh-filter-more" onClick$={() => (showAllBrands.value = !showAllBrands.value)}>
                  {showAllBrands.value
                    ? (locale.value === "fr" ? "Afficher moins" : "Show fewer")
                    : (locale.value === "fr" ? `Afficher les ${facetOptions.value.brands.length}` : `Show all ${facetOptions.value.brands.length}`)}
                </button>
              )}
            </div>
          )}
          {!isPdp.value && facetOptions.value.sizes.length > 1 && (
            <div class="home-catalog__filter-group">
              <div class="home-catalog__filter-title">{locale.value === "fr" ? "Taille" : "Size"}</div>
              <div class="sh-sizeopts">
                {/* With every collection showing, the list sticks to garment sizes;
                    boot and waist sizes appear once their collection is picked. */}
                {facetOptions.value.sizes.filter((sz) => activeCat.value !== "All" || SIZE_ORDER.includes(sz) || effFilters.value.sizes.includes(sz)).map((sz) => (
                  <button
                    key={sz}
                    type="button"
                    class={`sh-sizeopt ${effFilters.value.sizes.includes(sz) ? "active" : ""}`}
                    aria-pressed={effFilters.value.sizes.includes(sz)}
                    onClick$={() => {
                      const f = effFilters.value;
                      filters.value = { ...f, sizes: f.sizes.includes(sz) ? f.sizes.filter((x) => x !== sz) : [...f.sizes, sz] };
                      scrollProductsBelowBar();
                    }}
                  >{sz}</button>
                ))}
              </div>
            </div>
          )}
          {!isPdp.value && facetOptions.value.bands.length > 1 && (
            <div class="home-catalog__filter-group">
              <div class="home-catalog__filter-title">{locale.value === "fr" ? "Prix" : "Price"}</div>
              {facetOptions.value.bands.map((b) => (
                <button
                  key={b.id}
                  class={`home-catalog__filter-opt ${priceBands.value.includes(b.id) ? "active" : ""}`}
                  onClick$={() => {
                    priceBands.value = priceBands.value.includes(b.id) ? priceBands.value.filter((x) => x !== b.id) : [...priceBands.value, b.id];
                    scrollProductsBelowBar();
                  }}
                >
                  <span class="home-catalog__filter-check" />
                  {locale.value === "fr" ? b.fr : b.en}
                </button>
              ))}
            </div>
          )}
          {!isPdp.value && (effFilters.value.genders.length > 0 || effFilters.value.sizes.length > 0 || effFilters.value.brands.length > 0 || priceBands.value.length > 0) && (
            <button
              class="home-catalog__filter-clear"
              onClick$={() => {
                priceBands.value = [];
                filters.value = { cat: activeCat.value, genders: [], sizes: [], brands: [] };
                scrollProductsBelowBar();
              }}
            >
              {t("filter.clear", locale.value)}
            </button>
          )}
          {/* Working tool: sliders for the card spacing (bottom-left corner). */}
          <SpacingPanel />
        </aside>
        {isPdp.value ? (
          <div
            class="home-catalog__pdp-main"
            onClick$={(e, el) => {
              // Clicking the empty gutter/margin around the detail panel returns
              // to the catalog. Only the structural containers' own areas count
              // (this column's gutter, or the .apparel-catalog padding/backdrop),
              // never the panel content, breadcrumb, or related-item links inside.
              const t = e.target as HTMLElement;
              if (t === el || t.classList.contains("apparel-catalog")) nav("/shop/");
            }}
          >
            {pdpItem.value && (() => {
              // The same bar the shop has above its grid, used here as the
              // trail back: Shop, the collection, the category, this product.
              const p = pdpItem.value!;
              const g = groupOf(p.category);
              const fr = locale.value === "fr";
              return (
                <nav class="sh-results sh-results--pdp" aria-label={fr ? "Fil d’Ariane" : "Breadcrumb"}>
                  <ol class="sh-trail">
                    <li><Link href="/shop/">{fr ? "Boutique" : "Shop"}</Link></li>
                    {g && <li><Link href={`/shop/#${catSlug(g.key)}`}>{categoryLabel(g.key, locale.value)}</Link></li>}
                    {g && g.key !== p.category && g.cats.length > 1 && (
                      <li><Link href={`/shop/#${catSlug(p.category)}`}>{categoryLabel(p.category, locale.value)}</Link></li>
                    )}
                    {/* The page's own title is right below, so the trail ends on the
                        product code (the maker's style number, or our SKU). */}
                    <li aria-current="page">{((p as { details?: string }).details?.match(/#[A-Za-z0-9-]+/) ?? [p.sku])[0]}</li>
                  </ol>
                  <form
                    class="sh-results__search sh-results__search--pdp"
                    role="search"
                    preventdefault:submit
                    onSubmit$={(_, form) => {
                      const q = ((form.elements.namedItem("q") as HTMLInputElement | null)?.value ?? "").trim();
                      if (!q) return;
                      searchQuery.value = q;
                      activeCat.value = categoryForQuery(q, baseProducts.value);
                      nav("/shop/");
                    }}
                  >
                    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
                    <input type="search" name="q" autoComplete="off" placeholder={fr ? "Chercher dans la boutique" : "Search the shop"} aria-label={fr ? "Chercher dans la boutique" : "Search the shop"} />
                  </form>
                </nav>
              );
            })()}
            <Slot />
          </div>
        ) : (
          <div class={`apparel-grid apparel-grid--cols-3 sh-grid--c${gridCols.value}`}>
            <div class="sh-results">
              <p class="sh-results__count">
                <strong>
                  {searchQuery.value
                    ? (locale.value === "fr" ? `Résultats pour « ${searchQuery.value} »` : `Results for “${searchQuery.value}”`)
                    : activeCat.value === "All"
                      ? (locale.value === "fr" ? "Tous les produits" : "All products")
                      : categoryLabel(activeCat.value, locale.value)}
                </strong>
                <span>{sorted.value.length} {locale.value === "fr" ? (sorted.value.length === 1 ? "article" : "articles") : (sorted.value.length === 1 ? "item" : "items")}</span>
              </p>
              {(() => {
                const g = groupOf(activeCat.value);
                if (!g || g.cats.length < 2 || searchQuery.value) return null;
                return (
                  <div class="sh-subcats" role="group" aria-label={categoryLabel(g.key, locale.value)}>
                    {[g.key, ...g.cats].map((c) => (
                      <button key={c} type="button" class={`sh-subcats__chip ${activeCat.value === c ? "active" : ""}`}
                        onClick$={() => { activeCat.value = c; }}>
                        {c === g.key ? (locale.value === "fr" ? "Tout" : "All") : categoryLabel(c, locale.value)}
                      </button>
                    ))}
                  </div>
                );
              })()}
              {(effFilters.value.genders.length > 0 || effFilters.value.brands.length > 0 || effFilters.value.sizes.length > 0 || priceBands.value.length > 0) && (
                <ul class="sh-results__chips" aria-label={locale.value === "fr" ? "Filtres actifs" : "Active filters"}>
                  {effFilters.value.genders.map((g) => (
                    <li key={`g-${g}`}>
                      <button type="button" class="sh-chip" aria-label={(locale.value === "fr" ? "Retirer le filtre " : "Remove filter ") + t(`fit.${g.toLowerCase()}` as any, locale.value)}
                        onClick$={() => { const f = effFilters.value; filters.value = { ...f, genders: f.genders.filter((x) => x !== g) }; }}>
                        {t(`fit.${g.toLowerCase()}` as any, locale.value)}<span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  {effFilters.value.brands.map((b) => (
                    <li key={`b-${b}`}>
                      <button type="button" class="sh-chip" aria-label={(locale.value === "fr" ? "Retirer le filtre " : "Remove filter ") + b}
                        onClick$={() => { const f = effFilters.value; filters.value = { ...f, brands: f.brands.filter((x) => x !== b) }; }}>
                        {b}<span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  {effFilters.value.sizes.map((sz) => (
                    <li key={`s-${sz}`}>
                      <button type="button" class="sh-chip" aria-label={(locale.value === "fr" ? "Retirer le filtre " : "Remove filter ") + sz}
                        onClick$={() => { const f = effFilters.value; filters.value = { ...f, sizes: f.sizes.filter((x) => x !== sz) }; }}>
                        {sz}<span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  {PRICE_BANDS.filter((b) => priceBands.value.includes(b.id)).map((b) => (
                    <li key={`p-${b.id}`}>
                      <button type="button" class="sh-chip" aria-label={(locale.value === "fr" ? "Retirer le filtre " : "Remove filter ") + (locale.value === "fr" ? b.fr : b.en)}
                        onClick$={() => { priceBands.value = priceBands.value.filter((x) => x !== b.id); }}>
                        {locale.value === "fr" ? b.fr : b.en}<span aria-hidden="true">×</span>
                      </button>
                    </li>
                  ))}
                  <li>
                    <button type="button" class="sh-chip sh-chip--clear" onClick$={() => { priceBands.value = []; filters.value = { cat: activeCat.value, genders: [], sizes: [], brands: [] }; }}>
                      {locale.value === "fr" ? "Tout effacer" : "Clear all"}
                    </button>
                  </li>
                </ul>
              )}
              {/* Filters as menus in the bar (desktop); the sidebar keeps the
                  collections only. Each button shows how many are picked. */}
              <div class="sh-fbar">
                {facetOptions.value.genders.length >= 1 && (
                  <details class="sh-fmenu" name="sh-fmenu">
                    <summary>{t("filter.fit", locale.value)}{effFilters.value.genders.length > 0 && <b>{effFilters.value.genders.length}</b>}</summary>
                    <div class="sh-fmenu__panel">
                      {facetOptions.value.genders.map((g) => (
                        <button key={g} type="button" class={`home-catalog__filter-opt ${effFilters.value.genders.includes(g) ? "active" : ""}`}
                          onClick$={() => { const f = effFilters.value; filters.value = { ...f, genders: f.genders.includes(g) ? f.genders.filter((x) => x !== g) : [...f.genders, g] }; }}>
                          <span class="home-catalog__filter-check" />{t(`fit.${g.toLowerCase()}` as any, locale.value)}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
                {facetOptions.value.brands.length >= 1 && (
                  <details class="sh-fmenu" name="sh-fmenu">
                    <summary>{t("filter.brand", locale.value)}{effFilters.value.brands.length > 0 && <b>{effFilters.value.brands.length}</b>}</summary>
                    <div class="sh-fmenu__panel sh-fmenu__panel--cols">
                      {facetOptions.value.brands.map((b) => (
                        <button key={b} type="button" class={`home-catalog__filter-opt ${effFilters.value.brands.includes(b) ? "active" : ""}`}
                          onClick$={() => { const f = effFilters.value; filters.value = { ...f, brands: f.brands.includes(b) ? f.brands.filter((x) => x !== b) : [...f.brands, b] }; }}>
                          <span class="home-catalog__filter-check" />{b}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
                {facetOptions.value.sizes.length > 1 && (
                  <details class="sh-fmenu" name="sh-fmenu">
                    <summary>{locale.value === "fr" ? "Taille" : "Size"}{effFilters.value.sizes.length > 0 && <b>{effFilters.value.sizes.length}</b>}</summary>
                    <div class="sh-fmenu__panel sh-fmenu__panel--sizes">
                      {facetOptions.value.sizes.filter((sz) => activeCat.value !== "All" || SIZE_ORDER.includes(sz) || effFilters.value.sizes.includes(sz)).map((sz) => (
                        <button key={sz} type="button" class={`sh-sizeopt ${effFilters.value.sizes.includes(sz) ? "active" : ""}`} aria-pressed={effFilters.value.sizes.includes(sz)}
                          onClick$={() => { const f = effFilters.value; filters.value = { ...f, sizes: f.sizes.includes(sz) ? f.sizes.filter((x) => x !== sz) : [...f.sizes, sz] }; }}>{sz}</button>
                      ))}
                    </div>
                  </details>
                )}
                {facetOptions.value.bands.length > 1 && (
                  <details class="sh-fmenu" name="sh-fmenu">
                    <summary>{locale.value === "fr" ? "Prix" : "Price"}{priceBands.value.length > 0 && <b>{priceBands.value.length}</b>}</summary>
                    <div class="sh-fmenu__panel">
                      {facetOptions.value.bands.map((b) => (
                        <button key={b.id} type="button" class={`home-catalog__filter-opt ${priceBands.value.includes(b.id) ? "active" : ""}`}
                          onClick$={() => { priceBands.value = priceBands.value.includes(b.id) ? priceBands.value.filter((x) => x !== b.id) : [...priceBands.value, b.id]; }}>
                          <span class="home-catalog__filter-check" />{locale.value === "fr" ? b.fr : b.en}
                        </button>
                      ))}
                    </div>
                  </details>
                )}
              </div>
              {/* Search sits in the bar on desktop; the header keeps logo, nav, cart. */}
              <label class="sh-results__search sh-results__search--shop">
                <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8" /><path d="M21 21l-4.35-4.35" /></svg>
                <input
                  type="search"
                  autoComplete="off"
                  value={searchQuery.value}
                  placeholder={locale.value === "fr" ? "Chercher dans la boutique" : "Search the shop"}
                  aria-label={locale.value === "fr" ? "Chercher dans la boutique" : "Search the shop"}
                  onInput$={(_, el) => { searchQuery.value = el.value; activeCat.value = categoryForQuery(el.value, baseProducts.value); }}
                />
              </label>
              <div class="sh-density" role="group" aria-label={locale.value === "fr" ? "Produits par rangée" : "Products per row"}>
                {/* 2 per row is a testing view: big cards with their spacing labelled. */}
                {([2, 4, 5, 6] as const).map((n) => (
                  <button key={n} type="button" class={gridCols.value === n ? "active" : ""} aria-pressed={gridCols.value === n}
                    title={locale.value === "fr" ? `${n} par rangée` : `${n} per row`} onClick$={() => (gridCols.value = n)}>{n}</button>
                ))}
              </div>
              <label class="sh-results__sort">
                <span>{locale.value === "fr" ? "Trier par" : "Sort by"}</span>
                <select
                  value={sortKey.value}
                  onChange$={(_, el) => { sortKey.value = el.value as typeof sortKey.value; }}
                >
                  <option value="featured">{locale.value === "fr" ? "En vedette" : "Featured"}</option>
                  <option value="price-asc">{locale.value === "fr" ? "Prix : croissant" : "Price: low to high"}</option>
                  <option value="price-desc">{locale.value === "fr" ? "Prix : décroissant" : "Price: high to low"}</option>
                  <option value="name">{locale.value === "fr" ? "Nom : A à Z" : "Name: A to Z"}</option>
                </select>
              </label>
            </div>
            {sorted.value.length === 0 && (
              <div class="sh-empty">
                <p class="sh-empty__title">{locale.value === "fr" ? "Aucun produit ne correspond." : "No products match."}</p>
                <p class="sh-empty__text">
                  {searchQuery.value
                    ? (locale.value === "fr" ? "Essayez un autre mot, ou parcourez toutes les catégories." : "Try a different word, or browse all categories.")
                    : (locale.value === "fr" ? "Retirez un filtre pour voir plus d’articles." : "Remove a filter to see more items.")}
                </p>
                <button type="button" class="sh-empty__btn" onClick$={() => {
                  priceBands.value = [];
                  filters.value = { cat: activeCat.value, genders: [], sizes: [], brands: [] };
                  if (searchQuery.value) { window.dispatchEvent(new CustomEvent("apparel-search-clear")); searchQuery.value = ""; activeCat.value = "All"; }
                }}>
                  {searchQuery.value ? (locale.value === "fr" ? "Voir tous les produits" : "Show all products") : t("filter.clear", locale.value)}
                </button>
              </div>
            )}
            {sorted.value.map((item, i) => (
              <ProductCard key={item.sku} item={item} sku={item.sku} index={i} />
            ))}
          </div>
        )}
      </div>
    </section>
  );
});
