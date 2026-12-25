// Spacing editor: a working tool on the shop page (desktop). Pink lines show
// the measured spaces and blue tags the text sizes; dragging a line changes
// that space and dragging a tag changes the text (up/down for size, left/right
// for letter spacing). On product cards the lines show in the 2-per-row view;
// with Edit on they also show on the header, the tab and shop bars, the
// sidebar and the footer. Changes apply live, are remembered in this browser
// only, and can be copied out as a list to be made permanent.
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
    // Clear any earlier copy of the editor's styles first, so the starting
    // values are read from the untouched page (Reset returns to these).
    document.querySelectorAll("style[data-sp-panel]").forEach((n) => n.remove());
    const style = document.createElement("style");
    style.setAttribute("data-sp-panel", "");
    document.head.appendChild(style);
    // saved: card knobs by key. edits: any other space, by "selector|property".
    let saved: Record<string, number> = {};
    let edits: Record<string, { v: number; was: number; label: string }> = {};
    try {
      const st = JSON.parse(localStorage.getItem(STORE) || "{}");
      if (st && typeof st === "object" && "knobs" in st) { saved = st.knobs || {}; edits = st.edits || {}; }
      else saved = st || {};
    } catch { /* ignore */ }
    const defaults: Record<string, number> = {};
    const knob = (key: string) => KNOBS.find((k) => k.key === key)!;
    const listEl = el.querySelector<HTMLElement>(".sp-panel__list")!;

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
    const val = (key: string) => saved[key] ?? defaults[key];
    const knobCss = (k: Knob, v: number) => {
      // One value sets every space inside the card.
      if (k.key === "cardPad") return `html:root body .product-card { --sh-card-pad: ${v}px !important; --sh-card-edge: ${v}px !important; }`;
      if (k.key === "gridGap") return `html:root body .apparel-grid { gap: ${v}px !important; }`;
      const extra = k.key === "swatchSize" ? ` height: ${v}px !important;` : k.key === "swatchGap" ? ` column-gap: ${v}px !important; --sh-swatch-gap: ${v}px !important;` : "";
      const imp = k.key === "fsTitle" || k.key === "lsTitle" ? "" : " !important";
      // Text settings also reach the element's inner spans, which carry their own size.
      if (k.key === "fsChips") {
        const sels = [".product-card__brand", ".product-card__pricechip"].map((w) => `html:root body .product-card ${w}, html:root body .product-card ${w} *`).join(", ");
        return `${sels} { font-size: ${v}px !important; }`;
      }
      const sel = `html:root body .product-card ${k.write}`;
      const inner = k.group === "Text size" ? `, ${sel} *` : "";
      return `${sel}${inner} { ${k.prop}: ${v}px${imp};${extra} }`;
    };
    // Site-wide edits must beat the theme's long !important selectors.
    const strong = (sel: string) => `html:root:root:root body ${sel}${sel}${sel}${sel}${sel}`;
    const listChanged = () => {
      const lines = [
        ...KNOBS.filter((k) => saved[k.key] !== undefined).map((k) => `${k.label}: ${saved[k.key]}px (was ${defaults[k.key]}px)`),
        ...Object.values(edits).map((e) => `${e.label}: ${e.v}px (was ${e.was}px)`),
      ];
      return lines;
    };
    const apply = () => {
      style.textContent = [
        ...KNOBS.filter((k) => saved[k.key] !== undefined).map((k) => knobCss(k, saved[k.key])),
        ...Object.entries(edits).map(([id, e]) => { const [sel, prop] = id.split("|"); return `${strong(sel)} { ${prop}: ${e.v}px !important; }`; }),
      ].join("\n");
      try { localStorage.setItem(STORE, JSON.stringify({ knobs: saved, edits })); } catch { /* ignore */ }
      const lines = listChanged();
      listEl.textContent = lines.length ? lines.join("\n") : "Nothing changed yet. Drag a pink line or a blue size tag.";
      // Let the cards re-fit their titles and swatch rows to the new sizes.
      window.dispatchEvent(new Event("resize"));
    };

    // Starting values are read once the cards exist.
    const build = () => {
      if (!document.querySelector(".product-card__info")) return false;
      for (const k of KNOBS) { const d = readNow(k); if (d !== null) defaults[k.key] = d; }
      apply();
      return true;
    };
    let tries = 0;
    const timer = setInterval(() => { if (build() || ++tries > 40) clearInterval(timer); }, 150);

    const onClick = (e: Event) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-sp]")?.dataset.sp;
      if (act === "reset") {
        saved = {}; edits = {}; apply();
        KNOBS.forEach((k) => { const d = readNow(k); if (d !== null) defaults[k.key] = d; });
        redraw();
      }
      if (act === "copy") {
        const lines = listChanged();
        const btn = el.querySelector<HTMLElement>('[data-sp="copy"]')!;
        navigator.clipboard.writeText(lines.length ? lines.join("\n") : "No changes").then(() => { btn.textContent = "Copied"; }, () => { btn.textContent = "Copy failed"; });
        setTimeout(() => { btn.textContent = "Copy values"; }, 1500);
      }
      if (act === "edit") {
        const on = document.documentElement.classList.toggle("sp-edit");
        el.querySelector<HTMLElement>('[data-sp="edit"]')!.textContent = on ? "Edit: on" : "Edit: off";
        try { localStorage.setItem(STORE + "-edit", on ? "1" : ""); } catch { /* ignore */ }
        redraw();
      }
    };
    try { if (localStorage.getItem(STORE + "-edit") === "1") { document.documentElement.classList.add("sp-edit"); el.querySelector<HTMLElement>('[data-sp="edit"]')!.textContent = "Edit: on"; } } catch { /* ignore */ }

    // ── Drawing ───────────────────────────────────────────────────────────
    const layer = document.createElement("div");
    layer.className = "sp-ov";
    document.body.appendChild(layer);
    const px = (v: number) => `${Math.round(v * 10) / 10}`;
    const textBox = (e: Element) => { const g = document.createRange(); g.selectNodeContents(e); return g.getBoundingClientRect(); };
    const shown = (e: Element | null): e is HTMLElement => !!e && getComputedStyle(e).display !== "none" && getComputedStyle(e).visibility !== "hidden" && e.getBoundingClientRect().width > 0;
    // What a drag changes: a card setting, or one property of one part of the page.
    type Bind = { knob: string } | { sel: string; prop: string; label: string; now: number };
    type Drag = { bind: Bind; axis: "x" | "y"; scale: number; sign: 1 | -1 };
    let drags: Drag[] = [];
    let hz = 1;

    const draw = () => {
      if (dragging) return;
      layer.textContent = "";
      drags = [];
      // The site zooms the whole page on wide screens; undo that on the layer
      // so it is drawn in the same screen pixels the measurements come in.
      hz = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("zoom")) || 1;
      layer.style.setProperty("zoom", String(1 / hz));
      const frag = document.createDocumentFragment();
      let topBound = 0;
      // A measured space, drawn as a dimension line with end caps and its size.
      // "v" spans top to bottom, "h" left to right. Dragging it along its own
      // direction makes the space bigger or smaller.
      const gap = (x: number, y: number, w: number, h: number, shownV: number, bind: Bind | null, dir: "v" | "h", scale: number) => {
        if (y < topBound || y > innerHeight || x > innerWidth) return;
        const d = document.createElement("div");
        d.className = `sp-ov__dim sp-ov__dim--${dir}`;
        d.style.cssText = dir === "v"
          ? `left:${x + w / 2}px;top:${y}px;height:${Math.max(h, 0)}px`
          : `left:${x}px;top:${y + h / 2}px;width:${Math.max(w, 0)}px`;
        const t = document.createElement("span"); t.className = "sp-ov__tag";
        t.textContent = px(shownV);
        d.appendChild(t);
        if (bind) { d.dataset.drag = String(drags.length); drags.push({ bind, axis: dir === "v" ? "y" : "x", scale, sign: 1 }); }
        frag.appendChild(d);
      };
      const sizeTag = (e: Element | null, fs: string, ls: string | null, side: "tl" | "tr", scale: number) => {
        if (!shown(e)) return;
        const r = e.getBoundingClientRect();
        if (r.top - 12 < topBound) return;
        const t = document.createElement("span");
        t.className = `sp-ov__size${side === "tl" ? " sp-ov__size--left" : ""}`;
        t.textContent = `${px(parseFloat(getComputedStyle(e.firstElementChild ?? e).fontSize))}px`;
        t.style.cssText = side === "tr" ? `left:${r.right}px;top:${r.top}px` : `left:${r.left}px;top:${r.top}px`;
        t.dataset.drag = String(drags.length);
        drags.push({ bind: { knob: fs }, axis: "y", scale, sign: -1 });
        if (ls) { t.dataset.dragX = String(drags.length); drags.push({ bind: { knob: ls }, axis: "x", scale: scale * 20, sign: 1 }); }
        frag.appendChild(t);
      };

      // 1. Product cards, in the 2-per-row view (magnified to the 5-per-row size).
      const grid = document.querySelector(".apparel-grid.sh-grid--c2");
      if (grid) {
        topBound = Math.max(74, document.querySelector(".sh-results")?.getBoundingClientRect().bottom ?? 0);
        const gs = getComputedStyle(grid);
        const gw = grid.clientWidth - parseFloat(gs.paddingLeft) - parseFloat(gs.paddingRight);
        const cg = parseFloat(gs.columnGap) || 0;
        const five = (gw - 4 * cg) / 5, two = (gw - cg) / 2;
        const want = `${two / five}`;
        if ((grid as HTMLElement).style.getPropertyValue("--sh-c2-zoom") !== want) (grid as HTMLElement).style.setProperty("--sh-c2-zoom", want);
        const cards = [...grid.querySelectorAll(".product-card")];
        cards.forEach((card, i) => {
          const z = card.getBoundingClientRect().width / five || 1; // screen px per card px
          const cr = card.getBoundingClientRect();
          if (cr.bottom < 0 || cr.top > innerHeight) return;
          const img = card.querySelector(".product-card__image")?.getBoundingClientRect();
          const name = card.querySelector(".product-card__name");
          const dots = [...card.querySelectorAll(".product-card__color-dot")].map((d) => d.getBoundingClientRect());
          if (!img || !name || !dots.length) return;
          const n = name.getBoundingClientRect(), nt = textBox(name), d0 = dots[0];
          const pad: Bind = { knob: "cardPad" };
          const vx = cr.left + cr.width * 0.42;
          gap(vx, img.bottom, 28, n.top - img.bottom, (n.top - img.bottom) / z, pad, "v", z);
          gap(vx, n.bottom, 28, d0.top - n.bottom, (d0.top - n.bottom) / z, pad, "v", z);
          gap(vx, d0.bottom, 28, cr.bottom - d0.bottom, (cr.bottom - d0.bottom) / z, pad, "v", z);
          gap(cr.left, n.top, nt.left - cr.left, n.height, (nt.left - cr.left) / z, pad, "h", z);
          const sz = card.querySelector(".product-card__sizes");
          if (shown(sz)) { const st = textBox(sz); gap(st.right, st.top, cr.right - st.right, st.height, (cr.right - st.right) / z, pad, "h", z); }
          for (let k = 1; k < dots.length; k++) {
            const a = dots[k - 1], b = dots[k];
            gap(a.right, a.top, b.left - a.right, a.height, (b.left - a.right) / z, { knob: "swatchGap" }, "h", z);
          }
          // Swatch size tag: drag up or down.
          const sw = document.createElement("span"); sw.className = "sp-ov__size sp-ov__size--left"; sw.textContent = `${px(d0.width / z)}px`;
          sw.style.cssText = `left:${d0.left}px;top:${d0.bottom + 14}px`;
          sw.dataset.drag = String(drags.length); drags.push({ bind: { knob: "swatchSize" }, axis: "y", scale: z, sign: -1 });
          frag.appendChild(sw);
          const cn = card.querySelector(".product-card__color-name");
          if (shown(cn)) {
            const more = card.querySelector(".product-card__color-more");
            const last = shown(more) ? more.getBoundingClientRect() : dots[dots.length - 1];
            const ct = textBox(cn);
            gap(last.right, ct.top, ct.left - last.right, ct.height, (ct.left - last.right) / z, pad, "h", z);
          }
          for (const sel of [".product-card__brand", ".product-card__pricechip"]) {
            const c = card.querySelector(sel);
            if (!shown(c)) continue;
            const b = c.getBoundingClientRect(), t = textBox(c);
            gap(b.left, b.top, t.left - b.left, b.height, (t.left - b.left) / z, pad, "h", z);
            gap(t.right, b.top, b.right - t.right, b.height, (b.right - t.right) / z, pad, "h", z);
            const cs = getComputedStyle(c);
            const pt = parseFloat(cs.paddingTop) * z, pb = parseFloat(cs.paddingBottom) * z;
            const cx = t.left + t.width * 0.5 - 14;
            gap(cx, b.top, 28, pt, pt / z, pad, "v", z);
            gap(cx, b.bottom - pb, 28, pb, pb / z, pad, "v", z);
          }
          sizeTag(name, "fsTitle", "lsTitle", "tl", z);
          sizeTag(card.querySelector(".product-card__brand"), "fsChips", "lsBrand", "tl", z);
          sizeTag(card.querySelector(".product-card__pricechip"), "fsChips", "lsPrice", "tr", z);
          sizeTag(sz, "fsSizes", "lsSizes", "tr", z);
          sizeTag(card.querySelector(".product-card__gender"), "fsGender", "lsGender", "tl", z);
          sizeTag(cn, "fsColor", "lsColor", "tl", z);
          const next = cards[i + 1]?.getBoundingClientRect();
          if (next && Math.abs(next.top - cr.top) < 1) gap(cr.right, cr.top + cr.height / 2 - 20, next.left - cr.right, 40, (next.left - cr.right) / hz, { knob: "gridGap" }, "h", hz);
          const below = cards.find((c) => c.getBoundingClientRect().top > cr.bottom - 1 && Math.abs(c.getBoundingClientRect().left - cr.left) < 1)?.getBoundingClientRect();
          if (below) gap(cr.left + cr.width / 2 - 20, cr.bottom, 40, below.top - cr.bottom, (below.top - cr.bottom) / hz, { knob: "gridGap" }, "v", hz);
        });
      }

      // 2. Everywhere else, with Edit on: padding inside each named part, and
      //    the gap between items laid out in a row or column.
      // Shown with Edit on, and in the 2-per-row view.
      if (grid || document.documentElement.classList.contains("sp-edit")) {
        topBound = 0;
        // The whole page, apart from the product cards (drawn above) and the
        // editor itself.
        const regions = ["body"];
        const seen = new Set<Element>();
        // Repeated parts (every sidebar row, every tab) are shown once, on the
        // first one: they share one rule, so one line edits them all.
        const drawn = new Set<string>();
        for (const rs of regions) {
          for (const root of document.querySelectorAll(rs)) {
            if (!shown(root)) continue;
            const rr = root.getBoundingClientRect();
            if (rr.bottom < 0 || rr.top > innerHeight) continue;
            for (const e of [root, ...root.querySelectorAll("*")]) {
              if (seen.has(e) || e instanceof SVGElement || e.closest(".sp-panel, .sp-ov, .product-card")) continue;
              seen.add(e);
              const cls = [...e.classList].find((c) => !c.includes("--") && !/^(active|is-|q-|dot-pattern)/.test(c));
              if (!cls || !shown(e)) continue;
              const r = e.getBoundingClientRect();
              if (r.width < 12 || r.height < 12 || r.bottom < 0 || r.top > innerHeight) continue;
              // Skip closed dropdowns and anything else not actually on screen.
              if (!e.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true, opacityProperty: true, visibilityProperty: true } as CheckVisibilityOptions)) continue;
              const cs = getComputedStyle(e);
              const sel = `.${cls}`;
              if (drawn.has(sel)) continue;
              drawn.add(sel);
              const label = cls.replace(/^(sh|home|site)-/, "").replace(/__/g, " ").replace(/-/g, " ");
              const sides: [string, number][] = [["padding-top", parseFloat(cs.paddingTop)], ["padding-bottom", parseFloat(cs.paddingBottom)], ["padding-left", parseFloat(cs.paddingLeft)], ["padding-right", parseFloat(cs.paddingRight)]];
              for (const [prop, v] of sides) {
                if (!(v >= 1)) continue;
                const sv = v * hz; // screen px
                const b: Bind = { sel, prop, label: `${label} ${prop.replace("-", " ")}`, now: v };
                if (prop === "padding-top") gap(r.left + Math.min(16, r.width / 4), r.top, 0, sv, v, b, "v", hz);
                if (prop === "padding-bottom") gap(r.left + Math.min(16, r.width / 4), r.bottom - sv, 0, sv, v, b, "v", hz);
                if (prop === "padding-left") gap(r.left, r.top + Math.min(r.height / 2, 14), sv, 0, v, b, "h", hz);
                if (prop === "padding-right") gap(r.right - sv, r.top + Math.min(r.height / 2, 14), sv, 0, v, b, "h", hz);
              }
              // Gaps between children laid out with flex or grid.
              if (/flex|grid/.test(cs.display)) {
                const kids = [...e.children].filter(shown).map((k) => k.getBoundingClientRect());
                const cgap = parseFloat(cs.columnGap), rgap = parseFloat(cs.rowGap);
                for (let k = 1; k < kids.length; k++) {
                  const a = kids[k - 1], bb = kids[k];
                  // Only where the space really is the gap (not pushed apart by the layout).
                  if (cgap >= 1 && Math.abs(a.top - bb.top) < 4 && Math.abs((bb.left - a.right) / hz - cgap) < 1.5) {
                    gap(a.right, Math.max(a.top, bb.top), bb.left - a.right, Math.min(a.height, bb.height, 20), (bb.left - a.right) / hz, { sel, prop: "column-gap", label: `${label} gap`, now: cgap }, "h", hz);
                  } else if (rgap >= 1 && Math.abs((bb.top - a.bottom) / hz - rgap) < 1.5) {
                    gap(a.left, a.bottom, 20, bb.top - a.bottom, (bb.top - a.bottom) / hz, { sel, prop: "row-gap", label: `${label} row gap`, now: rgap }, "v", hz);
                  }
                }
              }
            }
          }
        }
      }
      layer.appendChild(frag);
    };
    let drawPending = 0;
    const redraw = () => { if (!drawPending) drawPending = requestAnimationFrame(() => { drawPending = 0; draw(); }); };

    // ── Dragging ──────────────────────────────────────────────────────────
    let dragging: null | { d: Drag; dx?: Drag; x0: number; y0: number; v0: number; vx0: number; node: HTMLElement } = null;
    const current = (b: Bind) => ("knob" in b ? val(b.knob) : (edits[`${b.sel}|${b.prop}`]?.v ?? b.now));
    const setVal = (b: Bind, v: number) => {
      if ("knob" in b) {
        const k = knob(b.knob);
        const step = k.step ?? 0.5;
        v = Math.min(k.max, Math.max(k.min, Math.round(v / step) * step));
        v = Math.round(v * 100) / 100;
        if (v === defaults[b.knob]) delete saved[b.knob]; else saved[b.knob] = v;
        return v;
      }
      v = Math.max(0, Math.round(v * 2) / 2);
      const id = `${b.sel}|${b.prop}`;
      const was = edits[id]?.was ?? b.now;
      if (v === was) delete edits[id]; else edits[id] = { v, was, label: b.label };
      return v;
    };
    const onDown = (e: PointerEvent) => {
      const node = (e.target as HTMLElement).closest<HTMLElement>("[data-drag]");
      if (!node || !layer.contains(node)) return;
      const d = drags[Number(node.dataset.drag)];
      if (!d) return;
      e.preventDefault();
      const dx = node.dataset.dragX ? drags[Number(node.dataset.dragX)] : undefined;
      dragging = { d, dx, x0: e.clientX, y0: e.clientY, v0: current(d.bind), vx0: dx ? current(dx.bind) : 0, node };
      node.classList.add("sp-ov--dragging");
      node.setPointerCapture(e.pointerId);
      document.documentElement.classList.add("sp-dragging");
    };
    const onDrag = (e: PointerEvent) => {
      if (!dragging) return;
      const { d, dx, x0, y0, v0, vx0, node } = dragging;
      const dist = (axis: "x" | "y", g: Drag) => ((axis === "x" ? e.clientX - x0 : e.clientY - y0) / hz) * (hz / g.scale) * g.sign;
      const v = setVal(d.bind, v0 + dist(d.axis, d));
      let label = `${px(v)}`;
      if (dx) { const lv = setVal(dx.bind, vx0 + dist("x", dx)); label = `${px(v)}px · ${px(lv)}`; }
      const tag = node.classList.contains("sp-ov__dim") ? node.querySelector(".sp-ov__tag") : node;
      if (tag) tag.textContent = node.classList.contains("sp-ov__dim") ? label : (dx ? label : `${label}px`);
      apply();
    };
    const onUp = () => {
      if (!dragging) return;
      dragging.node.classList.remove("sp-ov--dragging");
      dragging = null;
      document.documentElement.classList.remove("sp-dragging");
      redraw();
    };
    layer.addEventListener("pointerdown", onDown);
    layer.addEventListener("pointermove", onDrag);
    layer.addEventListener("pointerup", onUp);
    layer.addEventListener("pointercancel", onUp);

    addEventListener("scroll", redraw, { passive: true });
    addEventListener("resize", redraw);
    // Catches changes the editor doesn't cause (switching views, hover names).
    const drawTimer = setInterval(redraw, 400);
    el.addEventListener("click", onClick);
    cleanup(() => {
      clearInterval(timer); clearInterval(drawTimer);
      el.removeEventListener("click", onClick);
      removeEventListener("scroll", redraw); removeEventListener("resize", redraw);
      layer.remove(); style.remove();
      document.documentElement.classList.remove("sp-edit", "sp-dragging");
    });
  });

  return (
    <div ref={host} class="sp-panel" stoppropagation:click>
      <div class="sp-panel__head">
        <span class="sp-panel__title">Spacing</span>
        <button type="button" class="sp-panel__btn sp-panel__btn--edit" data-sp="edit">Edit: off</button>
        <button type="button" class="sp-panel__btn" data-sp="copy">Copy values</button>
        <button type="button" class="sp-panel__btn" data-sp="reset">Reset</button>
      </div>
      <p class="sp-panel__tip">Drag a pink line to change that space. Drag a blue size tag up or down for text size, left or right for letter spacing.</p>
      <pre class="sp-panel__list" />
    </div>
  );
});
