// Dev-only note button. Tap "Note", tap the part of the page the note is
// about, then type or dictate (the phone keyboard's own microphone works on
// any page). The note is saved with what was tapped, where, and how the page
// was set up, so it can be acted on without describing the spot. Notes go to
// dev-notes/notes.jsonl through the dev server (see vite.config.ts).
import { component$, useSignal, useVisibleTask$ } from "@builder.io/qwik";

// Readable description of an element: its chain of named parts, outermost
// first, e.g. "product card › price chip".
const PART = /^(?:[a-z]+-)?([a-z0-9]+(?:-[a-z0-9]+)*)(?:__([a-z0-9-]+))?$/;
const nice = (cls: string) => {
  const m = cls.match(PART);
  if (!m) return cls;
  const block = cls.split("__")[0].replace(/^(sh|home|apparel)-/, "").replace(/^xhero$/, "hero").replace(/-/g, " ");
  return m[2] ? `${block} › ${m[2].replace(/-/g, " ")}` : block;
};
// "product card › pricechip": the part's own name, inside the nearest named
// block (BEM-style class names: block__element).
function describe(el: Element) {
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    const cls = [...e.classList].find((c) => c.includes("__") && !c.includes("--"));
    if (cls) return nice(cls);
  }
  for (let e: Element | null = el; e && e !== document.body; e = e.parentElement) {
    const cls = [...e.classList].find((c) => !c.includes("--") && !/^(active|is-|q-)/.test(c));
    if (cls) return nice(cls);
  }
  return el.tagName.toLowerCase();
}
// The smallest element under the point, including ones that let taps through
// (the price and brand chips do), so the note lands on what was actually seen.
function hitAt(x: number, y: number, fallback: Element) {
  let best = fallback, area = Infinity;
  for (const e of document.body.querySelectorAll("*")) {
    if (e.closest(".dn")) continue;
    const r = e.getBoundingClientRect();
    if (r.width && x >= r.left && x <= r.right && y >= r.top && y <= r.bottom && r.width * r.height <= area && getComputedStyle(e).visibility !== "hidden") {
      best = e; area = r.width * r.height;
    }
  }
  return best;
}

export const DevNotes = component$(() => {
  const host = useSignal<HTMLElement>();

  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const el = host.value!;
    const tip = el.querySelector<HTMLElement>(".dn__tip")!;
    const sheet = el.querySelector<HTMLElement>(".dn__sheet")!;
    const where = el.querySelector<HTMLElement>(".dn__where")!;
    const text = el.querySelector<HTMLTextAreaElement>(".dn__text")!;
    const ring = el.querySelector<HTMLElement>(".dn__ring")!;
    let picked: { target: Element; context: Record<string, unknown> } | null = null;

    // The note button lives in the header (it stands in for search on the dev server).
    const triggers = () => document.querySelectorAll<HTMLElement>('[data-dn="start"]');
    const setCount = (n: number) => triggers().forEach((b) => { b.dataset.count = n ? String(n) : ""; });
    fetch("/__dev-notes").then((r) => r.json()).then((d) => setCount(d.count)).catch(() => {});

    const showRing = (t: Element | null) => {
      if (!t) { ring.hidden = true; return; }
      const r = t.getBoundingClientRect();
      ring.hidden = false;
      ring.style.cssText = `left:${r.left - 3}px;top:${r.top - 3}px;width:${r.width + 6}px;height:${r.height + 6}px`;
    };
    const stop = () => { document.documentElement.classList.remove("dn-picking"); tip.hidden = true; };
    const close = () => { stop(); sheet.hidden = true; showRing(null); picked = null; text.value = ""; };

    // While picking, the next tap selects instead of doing what it normally does.
    const onPick = (e: Event) => {
      if (!document.documentElement.classList.contains("dn-picking")) return;
      const t = e.target as Element;
      if (el.contains(t) || t.closest('[data-dn="start"]')) return;
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      if (e.type !== "click") return;
      const me = e as MouseEvent;
      const hit = hitAt(me.clientX, me.clientY, t);
      const card = hit.closest(".product-card");
      const grid = document.querySelector(".apparel-grid");
      const perRow = grid?.className.match(/sh-grid--c(\d)/)?.[1];
      picked = {
        target: hit,
        context: {
          part: describe(hit),
          tappedText: (hit.textContent || "").trim().replace(/\s+/g, " ").slice(0, 80),
          product: card?.querySelector(".product-card__name")?.textContent?.trim() || undefined,
          page: location.pathname + location.hash,
          screen: `${innerWidth}×${innerHeight}`,
          perRow: perRow ? Number(perRow) : undefined,
          theme: document.documentElement.dataset.theme,
          slide: document.querySelector(".sh-xhero__title")?.textContent?.trim() || undefined,
          scrollY: Math.round(scrollY),
        },
      };
      stop();
      showRing(hit);
      where.textContent = String(picked.context.part) + (picked.context.product ? ` — ${picked.context.product}` : "");
      sheet.hidden = false;
      text.focus();
    };
    for (const type of ["pointerdown", "mousedown", "touchstart", "click"]) addEventListener(type, onPick, { capture: true, passive: false });

    const onClick = async (e: Event) => {
      const act = (e.target as HTMLElement).closest<HTMLElement>("[data-dn]")?.dataset.dn;
      if (act === "start") {
        if (!sheet.hidden || document.documentElement.classList.contains("dn-picking")) { close(); return; }
        document.documentElement.classList.add("dn-picking");
        tip.hidden = false;
      }
      if (act === "cancel") close();
      if (act === "save" && picked && text.value.trim()) {
        const save = el.querySelector<HTMLButtonElement>('[data-dn="save"]')!;
        save.disabled = true;
        try {
          const r = await fetch("/__dev-notes", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...picked.context, text: text.value.trim() }) });
          const d = await r.json();
          if (!d.ok) throw new Error();
          setCount(d.count);
          close();
          triggers().forEach((b) => b.classList.add("dn-trigger--saved"));
          setTimeout(() => triggers().forEach((b) => b.classList.remove("dn-trigger--saved")), 1200);
        } catch {
          save.textContent = "Not saved, try again";
        } finally {
          save.disabled = false;
          setTimeout(() => { save.textContent = "Save note"; }, 2000);
        }
      }
    };
    document.addEventListener("click", onClick);
    const onScroll = () => { if (picked && !sheet.hidden) showRing(picked.target); };
    addEventListener("scroll", onScroll, { passive: true });
    cleanup(() => {
      for (const type of ["pointerdown", "mousedown", "touchstart", "click"]) removeEventListener(type, onPick, { capture: true });
      document.removeEventListener("click", onClick);
      removeEventListener("scroll", onScroll);
    });
   }, { strategy: "document-ready" });

  return (
    <div ref={host} class="dn">
      <div class="dn__ring" hidden />
      <p class="dn__tip" hidden>Tap the part of the page this note is about</p>
      <div class="dn__sheet" hidden role="dialog" aria-label="New note">
        <p class="dn__where" />
        <textarea class="dn__text" rows={3} placeholder="Type, or tap the keyboard's mic to speak" />
        <div class="dn__row">
          <button type="button" class="dn__cancel" data-dn="cancel">Cancel</button>
          <button type="button" class="dn__save" data-dn="save">Save note</button>
        </div>
      </div>
    </div>
  );
});
