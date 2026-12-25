// Spacing panel: a working tool pinned to the bottom-left of the shop sidebar.
// It lists the product card's spacing values and puts each on a slider, so
// spacing can be tuned by eye. Changes apply live, are remembered in this
// browser only, and can be copied out as a list to be made permanent.
import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";

interface Knob {
  key: string;
  label: string;
  /** Element the value is read from (first match on the page). */
  read: string;
  /** Selector and property the slider writes to. */
  write: string;
  prop: string;
  min: number;
  max: number;
  /** Label for an indented letter-spacing row, when not just "Letter spacing". */
  sub?: string;
  /** Slider step in px (default 0.5). */
  step?: number;
  /** Section heading this slider sits under. */
  group: "Spacing" | "Text size";
}

const KNOBS: Knob[] = [
  { key: "cardPad", label: "Card padding (all spacing)", read: ".product-card__info", write: "", prop: "padding-left", min: 0, max: 18, group: "Spacing" },
  { key: "swatchGap", label: "Between swatches", read: ".product-card__colors", write: ".product-card__colors", prop: "gap", min: 0, max: 10, group: "Spacing" },
  { key: "swatchSize", label: "Swatch size", read: ".product-card__color-dot", write: ".product-card__color-dot", prop: "width", min: 10, max: 24, group: "Spacing" },
  { key: "gridGap", label: "Between cards", read: ".apparel-grid", write: "", prop: "gap", min: 0, max: 20, group: "Spacing" },
  { key: "fsTitle", label: "Title", read: ".product-card__name", write: ".product-card__name-row .product-card__name", prop: "font-size", min: 10, max: 26, group: "Text size" },
  { key: "lsTitle", label: "Title letter spacing", read: ".product-card__name", write: ".product-card__name-row .product-card__name", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
  { key: "fsChips", label: "Brand and price chips", read: ".product-card__brand", write: ".product-card__brand", prop: "font-size", min: 8, max: 24, group: "Text size" },
  { key: "lsBrand", label: "Brand chip letter spacing", sub: "Brand letter spacing", read: ".product-card__brand", write: ".product-card__brand", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
  { key: "lsPrice", label: "Price chip letter spacing", sub: "Price letter spacing", read: ".product-card__pricechip", write: ".product-card__pricechip", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
  { key: "fsSizes", label: "Sizes", read: ".product-card__sizes", write: ".product-card__color-size-row .product-card__sizes", prop: "font-size", min: 8, max: 22, group: "Text size" },
  { key: "lsSizes", label: "Sizes letter spacing", read: ".product-card__sizes", write: ".product-card__color-size-row .product-card__sizes", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
  { key: "fsGender", label: "Men's / Women's", read: ".product-card__gender", write: ".product-card__color-size-row .product-card__gender", prop: "font-size", min: 8, max: 22, group: "Text size" },
  { key: "lsGender", label: "Men's / Women's letter spacing", read: ".product-card__gender", write: ".product-card__color-size-row .product-card__gender", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
  { key: "fsColor", label: "Colour name", read: ".product-card__color-name", write: ".product-card__colors .product-card__color-name", prop: "font-size", min: 8, max: 22, group: "Text size" },
  { key: "lsColor", label: "Colour name letter spacing", read: ".product-card__color-name", write: ".product-card__colors .product-card__color-name", prop: "letter-spacing", min: -2, max: 4, step: 0.05, group: "Text size" },
];

const STORE = "sh-spacing-panel";

export const SpacingPanel = component$(() => {
  const host = useSignal<HTMLElement>();

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const el = host.value;
    if (!el) return;
    // Clear any earlier copy of the panel's styles first, so the starting
    // values are read from the untouched cards (Reset returns to these).
    document.querySelectorAll("style[data-sp-panel]").forEach((n) => n.remove());
    const style = document.createElement("style");
    style.setAttribute("data-sp-panel", "");
    document.head.appendChild(style);
    let saved: Record<string, number> = {};
    try { saved = JSON.parse(localStorage.getItem(STORE) || "{}"); } catch { /* ignore */ }
    const defaults: Record<string, number> = {};
    const rows: Record<string, { input: HTMLInputElement; out: HTMLElement; row: HTMLElement }> = {};

    const readNow = (k: Knob): number | null => {
      const target = document.querySelector(k.read);
      if (!target) return null;
      const cs = getComputedStyle(target);
      const name = k.prop === "gap" ? "column-gap" : k.prop;
      const raw = cs.getPropertyValue(name);
      const v = raw === "normal" ? 0 : parseFloat(raw);
      const step = k.step ?? 0.5;
      return Number.isFinite(v) ? Math.round(Math.round(v / step) * step * 100) / 100 : null;
    };
    const apply = () => {
      style.textContent = KNOBS.filter((k) => saved[k.key] !== undefined).map((k) => {
        const v = saved[k.key];
        // One value sets both sides and the bottom; the left side also moves the
        // title, the swatches and the brand chip together.
        if (k.key === "cardPad") return `html:root body .product-card { --sh-card-pad: ${v}px !important; --sh-card-edge: ${v}px !important; }`;
        if (k.key === "gridGap") return `html:root body .apparel-grid { gap: ${v}px !important; }`;
        const extra = k.key === "swatchSize" ? ` height: ${v}px !important;` : k.key === "swatchGap" ? ` column-gap: ${v}px !important; --sh-swatch-gap: ${v}px !important;` : "";
        // The title is left overridable: long titles are still shrunk to fit.
        const imp = k.key === "fsTitle" || k.key === "lsTitle" ? "" : " !important";
        // Text settings also reach the element's inner spans, which carry
        // their own size (e.g. each size range inside the sizes label).
        // One size for both chips.
        if (k.key === "fsChips") {
          const sels = [".product-card__brand", ".product-card__pricechip"].map((w) => `html:root body .product-card ${w}, html:root body .product-card ${w} *`).join(", ");
          return `${sels} { font-size: ${v}px !important; }`;
        }
        const sel = `html:root body .product-card ${k.write}`;
        const inner = k.group === "Text size" ? `, ${sel} *` : "";
        return `${sel}${inner} { ${k.prop}: ${v}px${imp};${extra} }`;
      }).join("\n");
      try { localStorage.setItem(STORE, JSON.stringify(saved)); } catch { /* ignore */ }
      // Let the cards re-fit their titles and swatch rows to the new sizes.
      window.dispatchEvent(new Event("resize"));
    };
    const show = (k: Knob) => {
      const r = rows[k.key];
      const v = saved[k.key] ?? defaults[k.key];
      r.input.value = String(v);
      r.out.textContent = `${v}px`;
      r.out.classList.toggle("sp-panel__val--changed", saved[k.key] !== undefined);
    };

    // Build the panel once the cards exist (the values are read from them).
    const build = () => {
      if (!document.querySelector(".product-card__info")) return false;
      const list = el.querySelector<HTMLElement>(".sp-panel__list")!;
      list.textContent = "";
      let group = "";
      for (const k of KNOBS) {
        const d = readNow(k);
        if (d === null) continue;
        if (k.group !== group) {
          group = k.group;
          const h = document.createElement("div"); h.className = "sp-panel__group"; h.textContent = group;
          list.appendChild(h);
        }
        defaults[k.key] = d;
        const row = document.createElement("label");
        row.className = `sp-panel__row${k.prop === "letter-spacing" ? " sp-panel__row--sub" : ""}`;
        const name = document.createElement("span"); name.className = "sp-panel__name"; name.textContent = k.prop === "letter-spacing" ? (k.sub ?? "Letter spacing") : k.label;
        const out = document.createElement("span"); out.className = "sp-panel__val";
        const input = document.createElement("input");
        input.type = "range"; input.min = String(k.min); input.max = String(k.max); input.step = String(k.step ?? 0.5);
        input.setAttribute("aria-label", k.label);
        input.addEventListener("input", () => {
          const v = parseFloat(input.value);
          if (v === defaults[k.key]) delete saved[k.key]; else saved[k.key] = v;
          apply(); show(k);
        });
        row.append(name, out, input);
        list.appendChild(row);
        rows[k.key] = { input, out, row };
        show(k);
      }
      apply();
      return true;
    };
    let tries = 0;
    const timer = setInterval(() => { if (build() || ++tries > 40) clearInterval(timer); }, 150);

    const onClick = (e: Event) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-sp]")?.dataset.sp;
      if (act === "reset") {
        // Drop every override, then read the cards again so the sliders show
        // what the stylesheet really gives.
        saved = {}; apply();
        KNOBS.forEach((k) => { if (!rows[k.key]) return; const d = readNow(k); if (d !== null) defaults[k.key] = d; show(k); });
      }
      if (act === "copy") {
        const text = KNOBS.filter((k) => rows[k.key]).map((k) => `${k.label}: ${saved[k.key] ?? defaults[k.key]}px${saved[k.key] !== undefined ? ` (was ${defaults[k.key]}px)` : ""}`).join("\n");
        const btn = el.querySelector<HTMLElement>('[data-sp="copy"]')!;
        navigator.clipboard.writeText(text).then(() => { btn.textContent = "Copied"; }, () => { btn.textContent = "Copy failed"; });
        setTimeout(() => { btn.textContent = "Copy values"; }, 1500);
      }
      if (act === "toggle") document.documentElement.classList.toggle("sp-panel-closed");
    };
    // Hovering a part of a card lights up the slider that controls it.
    const zoneAt = (x: number, y: number, target: Element): string | null => {
      const card = target.closest(".product-card");
      if (!card) return target.closest(".apparel-grid") ? "gridGap" : null;
      // The chips let clicks through to the photo, so test them by position.
      const over = (sel: string) => {
        const r = card.querySelector(sel)?.getBoundingClientRect();
        return !!r && r.width > 0 && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom;
      };
      if (over(".product-card__pricechip")) return "fsPrice";
      if (over(".product-card__brand")) return "fsBrand";
      const info = card.querySelector(".product-card__info");
      const nameEl = card.querySelector(".product-card__name");
      const rowEl = card.querySelector(".product-card__color-size-row");
      if (!info || !nameEl || !rowEl) return null;
      const ir = info.getBoundingClientRect();
      if (y < ir.top) return null; // the photo
      const cs = getComputedStyle(info);
      if (x < ir.left + parseFloat(cs.paddingLeft) || x > ir.right - parseFloat(cs.paddingRight)) return "cardPad";
      const nr = nameEl.getBoundingClientRect();
      const rr = rowEl.getBoundingClientRect();
      if (y < nr.top) return "cardPad";
      if (y <= nr.bottom) return "fsTitle";
      if (y < rr.top) return "cardPad";
      if (y > rr.bottom) return "cardPad";
      if (target.closest(".product-card__color-dot")) return "swatchSize";
      if (target.closest(".product-card__color-name")) return "fsColor";
      if (target.closest(".product-card__gender")) return "fsGender";
      if (target.closest(".product-card__sizes")) return "fsSizes";
      const dots = card.querySelectorAll(".product-card__color-dot");
      if (dots.length > 1) {
        const a = dots[0].getBoundingClientRect(), b = dots[dots.length - 1].getBoundingClientRect();
        if (x > a.left && x < b.right) return "swatchGap";
      }
      return null;
    };
    let hot: string | null = null;
    let pending = 0;
    const light = (key: string | null) => {
      if (key === hot) return;
      const keys = (k: string | null) => (k ? [k, k.replace(/^fs/, "ls"), ...(k === "fsPrice" || k === "fsBrand" ? ["fsChips"] : [])] : []);
      keys(hot).forEach((k) => rows[k]?.row.classList.remove("sp-panel__row--hot"));
      hot = key;
      keys(hot).forEach((k) => rows[k]?.row.classList.add("sp-panel__row--hot"));
      if (hot && rows[hot]) rows[hot].row.scrollIntoView({ block: "nearest" });
    };
    const onMove = (e: MouseEvent) => {
      if (pending) return;
      pending = requestAnimationFrame(() => {
        pending = 0;
        const t = e.target instanceof Element ? e.target : null;
        light(t && !t.closest(".sp-panel") ? zoneAt(e.clientX, e.clientY, t) : hot);
      });
    };
    const onLeave = () => light(null);

    // In the 2-per-row testing view, every card shows its measured spacing and
    // text sizes on top of it. The numbers are measured from what is drawn, so
    // they are the real visible values, not the settings.
    const layer = document.createElement("div");
    layer.className = "sp-ov";
    document.body.appendChild(layer);
    const px = (v: number) => `${Math.round(v * 10) / 10}`;
    const textBox = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    const shown = (e: Element | null): e is HTMLElement => !!e && getComputedStyle(e).display !== "none" && e.getBoundingClientRect().width > 0;
    const draw = () => {
      layer.textContent = "";
      // The site zooms the whole page on wide screens; undo that on the layer
      // so it is drawn in the same screen pixels the measurements come in.
      const hz = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("zoom")) || 1;
      layer.style.setProperty("zoom", String(1 / hz));
      const grid = document.querySelector(".apparel-grid.sh-grid--c2");
      if (!grid) return;
      const frag = document.createDocumentFragment();
      const topBound = Math.max(74, document.querySelector(".sh-results")?.getBoundingClientRect().bottom ?? 0);
      // Cards are magnified in this view: show their real (unmagnified) px.
      let z = 1;
      // A measured space is drawn as a dimension line across it, with end
      // caps and its size beside it. "v" spans top to bottom, "h" left to right.
      const gap = (x: number, y: number, w: number, h: number, v: number, outside = false, dir: "v" | "h" = "h") => {
        if (y < topBound) return; // under the sticky header and shop bar
        const d = document.createElement("div");
        d.className = `sp-ov__dim sp-ov__dim--${dir}`;
        d.style.cssText = dir === "v"
          ? `left:${x + w / 2}px;top:${y}px;height:${Math.max(h, 0)}px`
          : `left:${x}px;top:${y + h / 2}px;width:${Math.max(w, 0)}px`;
        const t = document.createElement("span"); t.className = "sp-ov__tag";
        t.textContent = px(outside ? v : v / z); // spaces outside a card are not magnified
        d.appendChild(t); frag.appendChild(d);
      };
      const size = (e: Element | null, side: "tl" | "tr" = "tr") => {
        if (!shown(e)) return;
        const r = e.getBoundingClientRect();
        const t = document.createElement("span");
        t.className = "sp-ov__size";
        t.textContent = `${px(parseFloat(getComputedStyle(e.firstElementChild ?? e).fontSize))}px`;
        if (r.top - 12 < topBound) return;
        t.style.cssText = side === "tr" ? `left:${r.right}px;top:${r.top}px` : `left:${r.left}px;top:${r.top}px`;
        if (side === "tl") t.classList.add("sp-ov__size--left");
        frag.appendChild(t);
      };
      // Lay each card out at exactly the 5-per-row card width, magnified to
      // fill its column, so every number below is the 5-per-row value.
      const gs = getComputedStyle(grid);
      const gw = grid.clientWidth - parseFloat(gs.paddingLeft) - parseFloat(gs.paddingRight);
      const cg = parseFloat(gs.columnGap) || 0;
      const five = (gw - 4 * cg) / 5, two = (gw - cg) / 2;
      const want = `${two / five}`;
      if ((grid as HTMLElement).style.getPropertyValue("--sh-c2-zoom") !== want) (grid as HTMLElement).style.setProperty("--sh-c2-zoom", want);
      const cards = [...grid.querySelectorAll(".product-card")];
      cards.forEach((card, i) => {
        // Screen px per 5-per-row px, measured, so it holds in any browser.
        z = card.getBoundingClientRect().width / five || 1;
        const cr = card.getBoundingClientRect();
        if (cr.bottom < 0 || cr.top > innerHeight) return;
        const img = card.querySelector(".product-card__image")?.getBoundingClientRect();
        const name = card.querySelector(".product-card__name");
        const dots = [...card.querySelectorAll(".product-card__color-dot")].map((d) => d.getBoundingClientRect());
        if (!img || !name || !dots.length) return;
        const n = name.getBoundingClientRect(), nt = textBox(name), d0 = dots[0];
        // Vertical spaces, stacked in one column at the left.
        const vx = cr.left + cr.width * 0.42;
        gap(vx, img.bottom, 28, n.top - img.bottom, n.top - img.bottom, false, "v");
        gap(vx, n.bottom, 28, d0.top - n.bottom, d0.top - n.bottom, false, "v");
        gap(vx, d0.bottom, 28, cr.bottom - d0.bottom, cr.bottom - d0.bottom, false, "v");
        // Side edges.
        gap(cr.left, n.top, nt.left - cr.left, n.height, nt.left - cr.left);
        const sz = card.querySelector(".product-card__sizes");
        if (shown(sz)) { const st = textBox(sz); gap(st.right, st.top, cr.right - st.right, st.height, cr.right - st.right); }
        // Swatches: the gap between the first two, and the swatch size.
        // Every gap between swatches gets its own line, level with the swatches,
        // so each one reads as the space between those two swatches.
        for (let k = 1; k < dots.length; k++) {
          const a = dots[k - 1], b = dots[k];
          gap(a.right, a.top, b.left - a.right, a.height, b.left - a.right);
        }
        const sw = document.createElement("span"); sw.className = "sp-ov__size sp-ov__size--left"; sw.textContent = `${px(d0.width / z)}px`;
        sw.style.cssText = `left:${d0.left}px;top:${d0.bottom + 2}px`; frag.appendChild(sw);
        // Colour name to swatches (when a name is showing).
        const cn = card.querySelector(".product-card__color-name");
        if (shown(cn)) {
          // Measured from whatever sits just before the name: the last swatch,
          // or the "+" when some swatches are folded into it.
          const more = card.querySelector(".product-card__color-more");
          const last = shown(more) ? more.getBoundingClientRect() : dots[dots.length - 1];
          const ct = textBox(cn);
          gap(last.right, ct.top, ct.left - last.right, ct.height, ct.left - last.right);
        }
        // Padding inside the chips, both sides.
        for (const sel of [".product-card__brand", ".product-card__pricechip"]) {
          const c = card.querySelector(sel);
          if (!shown(c)) continue;
          const b = c.getBoundingClientRect(), t = textBox(c);
          gap(b.left, b.top, t.left - b.left, b.height, t.left - b.left);
          gap(t.right, b.top, b.right - t.right, b.height, b.right - t.right);
          // Above and below the letters (the chip is trimmed to its letters, so
          // its top and bottom padding are exactly the visible space).
          const cs = getComputedStyle(c);
          const pt = parseFloat(cs.paddingTop) * z, pb = parseFloat(cs.paddingBottom) * z;
          const cx = t.left + t.width * 0.5 - 14;
          gap(cx, b.top, 28, pt, pt, false, "v");
          gap(cx, b.bottom - pb, 28, pb, pb, false, "v");
        }
        // Text sizes.
        size(name, "tl");
        size(card.querySelector(".product-card__brand"), "tl");
        size(card.querySelector(".product-card__pricechip"));
        size(sz);
        size(card.querySelector(".product-card__gender"), "tl");
        size(cn, "tl");
        // Space to the next card across and the card below.
        const next = cards[i + 1]?.getBoundingClientRect();
        if (next && Math.abs(next.top - cr.top) < 1) gap(cr.right, cr.top + cr.height / 2 - 20, next.left - cr.right, 40, next.left - cr.right, true);
        const below = cards.find((c) => c.getBoundingClientRect().top > cr.bottom - 1 && Math.abs(c.getBoundingClientRect().left - cr.left) < 1)?.getBoundingClientRect();
        if (below) gap(cr.left + cr.width / 2 - 20, cr.bottom, 40, below.top - cr.bottom, below.top - cr.bottom, true, "v");
      });
      layer.appendChild(frag);
    };
    let drawPending = 0;
    const redraw = () => { if (!drawPending) drawPending = requestAnimationFrame(() => { drawPending = 0; draw(); }); };
    addEventListener("scroll", redraw, { passive: true });
    addEventListener("resize", redraw);
    el.addEventListener("input", () => setTimeout(redraw, 60));
    // Catches changes the panel doesn't cause (switching views, hover names).
    const drawTimer = setInterval(redraw, 400);
    document.addEventListener("mousemove", onMove);
    document.documentElement.addEventListener("mouseleave", onLeave);
    el.addEventListener("click", onClick);
    cleanup(() => { clearInterval(timer); el.removeEventListener("click", onClick); document.removeEventListener("mousemove", onMove); document.documentElement.removeEventListener("mouseleave", onLeave); cancelAnimationFrame(pending); clearInterval(drawTimer); removeEventListener("scroll", redraw); removeEventListener("resize", redraw); layer.remove(); style.remove(); });
  });

  return (
    <div ref={host} class="sp-panel" stoppropagation:click>
      <div class="sp-panel__head">
        <button type="button" class="sp-panel__title" data-sp="toggle">Product card</button>
        <button type="button" class="sp-panel__btn" data-sp="copy">Copy values</button>
        <button type="button" class="sp-panel__btn" data-sp="reset">Reset</button>
      </div>
      <div class="sp-panel__list" />
    </div>
  );
});
