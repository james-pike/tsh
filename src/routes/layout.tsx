import { component$, Slot, useSignal, useTask$, useVisibleTask$, $, sync$, useContextProvider, useStore, useComputed$, isBrowser } from "@builder.io/qwik";
import { fastScrollTo } from "../lib/scroll";
import { Modal, Accordion } from '@qwik-ui/headless';
import {
  Link,
  routeAction$,
  routeLoader$,
  server$,
  useLocation,
  useNavigate,
  z,
  zod$,
} from "@builder.io/qwik-city";
import { createClient } from "@libsql/client";
import { LocaleContext, t } from "../i18n";
import { SecondaryBarContext } from "../context/secondary-bar";
import type { Locale } from "../i18n";
import { allProducts, colorName, categoryLabel } from "./apparel/products";
import { getGiftCard, giftContribution, deductGiftCard, isDemoGiftCode } from "../lib/giftcards";
import { sortColorsWhiteLast } from "./apparel/utils";
import { CATEGORY_ICONS, CATEGORY_GROUPS, catSlug, groupOf } from "../lib/categories";
import { inStore } from "../lib/lineup";
import { sendConfirmationEmail } from "../lib/orders";
import type { OrderEmailData, PaymentMethod } from "../lib/orders";
import { createCheckoutSession } from "../lib/stripe";

const LOCALE_COOKIE = "ce_locale";
const CART_STORAGE_KEY = "ce_cart_mn_gift";

// The home hero has been removed — "/" is now the catalog itself, so the header
// must always be visible (solid, with its logo) exactly like every other route,
// including the product pages. Hero slide-in mode is therefore OFF.

// Canadian provincial sales tax rates (combined GST/HST/PST/QST)
const PROVINCE_TAX: Record<string, number> = {
  AB: 0.05, BC: 0.12, MB: 0.12, NB: 0.15, NL: 0.15,
  NS: 0.14, ON: 0.13, PE: 0.15, QC: 0.14975, SK: 0.11,
};
const PROVINCE_NAMES: Record<string, string> = {
  AB: "Alberta", BC: "British Columbia", MB: "Manitoba",
  NB: "New Brunswick", NL: "Newfoundland and Labrador",
  NS: "Nova Scotia", ON: "Ontario", PE: "Prince Edward Island",
  QC: "Quebec", SK: "Saskatchewan",
};

// The header's height drives every scroll offset in the app: the sticky strips
// (catalog tabs, apparel titlebar, product breadcrumb) pin directly beneath it,
// so anything scrolling content "to just below the bars" has to know it. This
// used to be a hardcoded `innerWidth < 601 ? 64 : (<= 1024 ? 67 : 58)` chain,
// copied into a dozen call sites — and it silently desynced from the CSS every
// time a bar height changed, parking content a few px under the header.
// Measure the element instead; fall back to the CSS custom property that sets
// the same height, and only then to a literal.
// NB this is the header's BOTTOM EDGE once pinned, not its height. On desktop
// the header is pinned 4px down from the viewport top (a strip of the greige
// surround shows above the card), so bottom = 4 + height. Using the height
// alone puts content 4px too high — under the header — which is what made the
// tab bar and breadcrumb look short after a tab click.
// Store pages, in header / menu / footer order.
const SITE_PAGES = [
  { href: "/", en: "Home", fr: "Accueil" },
  { href: "/shop/", en: "Shop", fr: "Boutique" },
  { href: "/about/", en: "About", fr: "À propos" },
  { href: "/faq/", en: "FAQ", fr: "FAQ" },
  { href: "/contact/", en: "Contact", fr: "Nous joindre" },
];

export function stickyTop(): number {
  const el = document.querySelector(".site-header") as HTMLElement | null;
  if (el) {
    const rect = el.getBoundingClientRect();
    if (rect.height > 0) {
      const cs = getComputedStyle(el);
      const offset = cs.position === "sticky" || cs.position === "fixed" ? parseFloat(cs.top) || 0 : 0;
      return Math.round(offset + rect.height);
    }
  }
  return 64;
}

export const useLocaleLoader = routeLoader$(({ cookie }) => {
  const saved = cookie.get(LOCALE_COOKIE)?.value;
  return (saved === "fr" ? "fr" : "en") as Locale;
});

export const useCartCountLoader = routeLoader$(({ cookie }) => {
  return parseInt(cookie.get("ce_cart_count")?.value || "0", 10);
});

// Look up a gift card's balance from the checkout form (before submitting), so
// the UI can show how much it covers and how much is left for the card.
//
// This is a server$ RPC, NOT a routeAction$: a routeAction submit runs the
// router lifecycle, which fired the "close the cart on navigation" visible-task
// and booted the user out of the checkout drawer on every Apply. server$ is a
// plain server call with no navigation, so the drawer stays put.
export const checkGiftCardBalance = server$(async function (code: string) {
  const env = this.env;
  const tursoUrl = env.get("TURSO_URL") || env.get("VITE_TURSO_URL");
  const tursoToken = env.get("TURSO_AUTH_TOKEN") || env.get("VITE_TURSO_AUTH_TOKEN");
  // Dev demo card works without a database (never in production builds).
  if (isDemoGiftCode(code || "")) return { valid: true, balance: 250, firstName: "Jordan", lastName: "Sample" };
  if (!tursoUrl || !tursoToken) return { valid: false, balance: 0, error: "not_configured" as const };
  const db = createClient({ url: tursoUrl, authToken: tursoToken });
  const card = await getGiftCard(db, (code || "").slice(0, 64));
  if (!card || !card.active) return { valid: false, balance: 0, firstName: "", lastName: "" };
  return { valid: true, balance: card.balance, firstName: card.firstName, lastName: card.lastName };
});

export const useSubmitOrder = routeAction$(
  async (data, { fail, env, url }) => {
    // Store orders are tagged to the gift vendor bucket.
    const vendor = "modernniagara-gift";
    // Read from non-prefixed names first, fall back to VITE_* for backward compat.
    // Both are safe at runtime — env.get() reads server env, never bundles.
    const tursoUrl = env.get("TURSO_URL") || env.get("VITE_TURSO_URL");
    const tursoToken = env.get("TURSO_AUTH_TOKEN") || env.get("VITE_TURSO_AUTH_TOKEN");
    const apiKey = env.get("RESEND_API_KEY") || env.get("VITE_RESEND_API_KEY");
    const stripeKey = env.get("STRIPE_SECRET_KEY") || env.get("VITE_STRIPE_SECRET_KEY");

    const { employee, items, date, idempotencyKey } = data;
    const paymentMethod = (data.paymentMethod || "po") as PaymentMethod;
    const wantsGift = paymentMethod === "giftcard" || paymentMethod === "giftcard_card";
    const wantsCard = paymentMethod === "card" || paymentMethod === "giftcard_card";

    const province = employee.province;
    if (!province || !PROVINCE_TAX[province]) {
      return fail(400, { message: "Please select a province before submitting the order." });
    }
    if (!employee.address1?.trim() || !employee.city?.trim() || !employee.postal?.trim()) {
      return fail(400, { message: "A full shipping address (street, city, postal code) is required." });
    }
    // The store pays by gift card and/or credit card — no PO.
    if (paymentMethod === "po") {
      return fail(400, { message: "Please pay with a gift card or credit card." });
    }
    const taxRate = PROVINCE_TAX[province];
    const taxPct = +(taxRate * 100).toFixed(3);
    const subtotal = items.reduce((sum, i) => sum + (Number(i.price) || 0) * i.quantity, 0);
    const tax = subtotal * taxRate;
    const total = +(subtotal + tax).toFixed(2);

    // Dry-run / test mode (local .env only — never set in production). Runs the
    // full validation + UI flow but skips the Turso write, gift/Stripe, and email:
    //   ORDER_TEST_MODE=1|true|yes  -> simulate SUCCESS (no DB, no email)
    //   ORDER_TEST_MODE=fail        -> simulate the real DB-failure response
    const testModeVal = (env.get("ORDER_TEST_MODE") || env.get("VITE_ORDER_TEST_MODE") || "").trim().toLowerCase();
    if (testModeVal === "fail") {
      console.warn("[ORDER_TEST_MODE=fail] Simulating a failed order (no DB, no email).");
      return fail(500, { message: "Order could not be saved. Please try again." });
    }
    // Dev demo gift card (see lib/giftcards.ts): simulate the order — no DB write,
    // no email, no charge. Never matches in a production build.
    if (data.giftCardCode && isDemoGiftCode(data.giftCardCode)) {
      console.warn("[demo gift card] Simulated order — nothing saved or sent.", { total });
      return { success: true, orderNumber: "MN-DEMO" };
    }
    if (/^(1|true|yes)$/.test(testModeVal)) {
      console.warn("[ORDER_TEST_MODE] Skipping DB insert + email. Simulated order.", { vendor, total });
      return { success: true, orderNumber: "MN-TEST" };
    }

    if (!tursoUrl || !tursoToken) {
      return fail(500, { message: "Order database not configured (missing env vars)" });
    }
    const db = createClient({ url: tursoUrl, authToken: tursoToken });

    // A gift card is optional. When one is used, the name on the card is the
    // order's name; otherwise the customer's own name is required.
    if (wantsGift) {
      if (!data.giftCardCode) return fail(400, { message: "Enter your gift card number." });
      const holder = await getGiftCard(db, data.giftCardCode);
      if (!holder || !holder.active) return fail(400, { message: "Gift card not found or inactive." });
      const holderName = `${holder.firstName} ${holder.lastName}`.trim();
      if (holderName) employee.name = holderName;
    }
    if (!employee.name?.trim()) return fail(400, { message: "Enter your first and last name." });

    // ---- Resolve the gift-card contribution (if any) ----
    let giftAmount = 0;
    let giftCode = "";
    if (wantsGift) {
      if (!data.giftCardCode) {
        return fail(400, { message: "Enter a gift card code, or choose a different payment method." });
      }
      const card = await getGiftCard(db, data.giftCardCode);
      if (!card || !card.active) {
        return fail(400, { message: "Gift card not found or inactive." });
      }
      giftAmount = giftContribution(card, total);
      giftCode = card.code;
    }
    const remaining = +(total - giftAmount).toFixed(2);

    // Gift-card-only but the balance doesn't cover the order → they must add a card.
    if (paymentMethod === "giftcard" && remaining > 0) {
      return fail(400, {
        message: `Gift card covers $${giftAmount.toFixed(2)} of $${total.toFixed(2)}. Choose "Gift card + credit card" to pay the $${remaining.toFixed(2)} balance.`,
      });
    }
    const cardAmount = wantsCard ? remaining : 0;
    // DEV-ONLY simulated payment: when there's no Stripe key AND we're running
    // the dev server, the card charge is faked so the whole post-checkout flow
    // (order finalized + email + gift-card deduction + success page) can be
    // tested before a Stripe account exists. `import.meta.env.DEV` is compile-
    // time false in a production build, so this branch is dead code in prod.
    const simulateCard = !stripeKey && !!import.meta.env.DEV;
    if (wantsCard && cardAmount > 0 && !stripeKey && !simulateCard) {
      return fail(500, { message: "Card payments are not configured yet (missing Stripe key)." });
    }

    // ---- Persist the order (status depends on whether a card charge follows) ----
    // 'paid'             — gift card covered it in full
    // 'awaiting_payment' — a Stripe card charge is required; the webhook flips it
    //                      to 'paid' and deducts the gift card once payment lands.
    const status = cardAmount > 0 ? "awaiting_payment" : "paid";
    let orderNumber = "";
    let orderId: bigint | number | null = null;
    // Empty string must become NULL so orders without a key don't collide on the
    // unique index (SQLite treats NULLs as distinct, empty strings not).
    const idemKey = (idempotencyKey || "").trim() || null;
    try {
      // Warm up the connection before writing. Turso databases on low-traffic
      // apps can be cold, and the first request after idle can fail or be slow.
      // Retry a harmless SELECT a few times (with backoff) to wake it. We retry
      // only this read — never the INSERT — so a cold start can't create a
      // duplicate order. The INSERT below then runs once on a live connection.
      const WARMUP_TRIES = 3;
      let warmErr: unknown = null;
      for (let attempt = 1; attempt <= WARMUP_TRIES; attempt++) {
        try {
          await db.execute("SELECT 1");
          warmErr = null;
          break;
        } catch (err) {
          warmErr = err;
          console.warn(`Turso warmup attempt ${attempt}/${WARMUP_TRIES} failed:`, err);
          if (attempt < WARMUP_TRIES) await new Promise((r) => setTimeout(r, 600 * attempt));
        }
      }
      if (warmErr) throw warmErr;

      try {
        const result = await db.execute({
          sql: `INSERT INTO orders (vendor, emp_number, emp_name, emp_dept, po_number, items, total, status, payment_method, gift_card_code, gift_amount, card_amount, device, idempotency_key, created_at, updated_at)
                VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, datetime('now'), datetime('now'))`,
          args: [
            vendor,
            "",
            // The name IS stored (so the admin knows who ordered); email/phone are
            // NOT — for card orders they travel through Stripe metadata to the
            // webhook, never a column here. See the privacy policy.
            employee.name || "",
            "",
            employee.po || "",
            JSON.stringify(items),
            total,
            status,
            paymentMethod,
            giftCode,
            giftAmount,
            cardAmount,
            data.device || null,
            idemKey,
          ],
        });
        orderId = (result.lastInsertRowid as any) ?? null;
      } catch (err) {
        // Idempotent replay: if this key already produced an order (a prior
        // attempt saved before the response was lost), reuse that same order
        // instead of inserting a duplicate. Any other error propagates.
        if (idemKey && /UNIQUE constraint failed/i.test(String((err as any)?.message ?? err))) {
          const existing = await db.execute({
            sql: "SELECT id FROM orders WHERE idempotency_key = ?",
            args: [idemKey],
          });
          if (existing.rows.length > 0) {
            orderId = (existing.rows[0] as any).id;
            console.warn("Idempotent replay — reusing existing order for key", idemKey);
          } else {
            throw err;
          }
        } else {
          throw err;
        }
      }

      // Confirm the row actually persisted before telling the customer it went
      // through — a silent non-write returns 0 rows and we fail loudly instead
      // of showing a false success.
      if (orderId == null) {
        console.error("Insert returned no rowid — order not confirmed");
        return fail(500, { message: "Order could not be confirmed. Please try again." });
      }
      const check = await db.execute({ sql: "SELECT id FROM orders WHERE id = ?", args: [orderId as any] });
      if (check.rows.length === 0) {
        console.error("Order row not found after insert — order not confirmed", orderId);
        return fail(500, { message: "Order could not be confirmed. Please try again." });
      }
      const seq = await db.execute({
        sql: "SELECT COUNT(*) AS n FROM orders WHERE vendor LIKE 'modernniagara%' AND id <= ?",
        args: [orderId as any],
      });
      const n = Number((seq.rows[0] as any)?.n) || Number(orderId);
      orderNumber = `MN-${n}`;
    } catch (err) {
      console.error("Failed to save order to database:", err);
      return fail(500, { message: "Order could not be saved. Please try again." });
    }

    const provinceName = PROVINCE_NAMES[province] || province;
    const fromAddress = env.get("RESEND_FROM") || env.get("VITE_RESEND_FROM") || "The Safety House <onboarding@resend.dev>";
    const staffAddresses = (env.get("ORDER_NOTIFY_TO") || env.get("VITE_ORDER_NOTIFY_TO") || "cs@safetyhouse.ca")
      .split(",").map((a) => a.trim()).filter(Boolean);

    // Absolute origin for the email logo (hosted raster, since email can't
    // render the header's inline SVG). Prefer SITE_URL, fall back to request.
    const emailLogoUrl = (() => {
      let b = (env.get("SITE_URL") || url.origin || "").trim();
      if (b && !/^https?:\/\//i.test(b)) b = "https://" + b;
      let origin = url.origin;
      try { origin = new URL(b).origin; } catch { origin = url.origin; }
      return `${origin}/sh/logo-white.png`;
    })();

    // Build the confirmation-email payload once (used by the no-card path and
    // the dev simulated-card path).
    const buildEmailData = (): OrderEmailData => ({
      orderNumber, date, logoUrl: emailLogoUrl,
      employee: {
        name: employee.name, email: employee.email, phone: employee.phone,
        department: employee.department, provinceName, provinceCode: province,
        address1: employee.address1, city: employee.city, postal: employee.postal, po: employee.po,
      },
      items: items as any,
      subtotal, taxPct, tax, total,
      payment: { method: paymentMethod, giftCardCode: giftCode || undefined, giftAmount, cardAmount },
    });

    // ---- DEV simulated card payment (no Stripe key) ----
    // Finalize exactly like the webhook would after a real charge, then land on
    // the success page. Dev-only (see `simulateCard`).
    if (cardAmount > 0 && simulateCard) {
      if (giftAmount > 0) {
        const ok = await deductGiftCard(db, giftCode, giftAmount);
        if (ok) {
          await db.execute({
            sql: "INSERT INTO gift_card_transactions (code, amount, order_ref) VALUES (?, ?, ?)",
            args: [giftCode, giftAmount, orderNumber],
          });
        }
      }
      await db.execute({
        sql: "UPDATE orders SET status = 'paid', paid_at = datetime('now') WHERE id = ?",
        args: [orderId as any],
      });
      if (apiKey) await sendConfirmationEmail({ apiKey, from: fromAddress, staffAddresses }, buildEmailData());
      // Build the return-URL base from the ORIGIN only. Stripe needs an absolute
      // https URL, and a SITE_URL that includes a path (".../apparel") would push
      // success_url to /checkout/success/ — a non-existent route. Add a
      // scheme if missing, then strip everything to scheme+host.
      let siteBase = (env.get("SITE_URL") || url.origin || "").trim();
      if (siteBase && !/^https?:\/\//i.test(siteBase)) siteBase = "https://" + siteBase;
      let siteUrl = url.origin;
      try { siteUrl = new URL(siteBase).origin; } catch { siteUrl = url.origin; }
      console.warn(`[DEV] Simulated card payment for order ${orderNumber} — no Stripe key set.`);
      return { redirectUrl: `${siteUrl}/checkout/success/?test=1`, orderNumber };
    }

    // ---- Card required → hand off to Stripe Checkout ----
    if (cardAmount > 0) {
      // Build the return-URL base from the ORIGIN only. Stripe needs an absolute
      // https URL, and a SITE_URL that includes a path (".../apparel") would push
      // success_url to /checkout/success/ — a non-existent route. Add a
      // scheme if missing, then strip everything to scheme+host.
      let siteBase = (env.get("SITE_URL") || url.origin || "").trim();
      if (siteBase && !/^https?:\/\//i.test(siteBase)) siteBase = "https://" + siteBase;
      let siteUrl = url.origin;
      try { siteUrl = new URL(siteBase).origin; } catch { siteUrl = url.origin; }
      try {
        const session = await createCheckoutSession({
          secretKey: stripeKey!,
          amountCents: Math.round(cardAmount * 100),
          currency: "cad",
          description: `The Safety House order ${orderNumber} — balance after gift card`,
          successUrl: `${siteUrl}/checkout/success/?session_id={CHECKOUT_SESSION_ID}`,
          cancelUrl: `${siteUrl}/checkout/cancelled/`,
          customerEmail: (employee.email || "").trim() || undefined,
          // Everything the webhook needs to finalize + email, WITHOUT storing PII
          // in our DB. Items are loaded from the order row by id.
          metadata: {
            order_id: String(orderId ?? ""),
            order_number: orderNumber,
            employee_name: employee.name || "",
            customer_email: (employee.email || "").trim(),
            customer_phone: employee.phone || "",
            department: employee.department || "",
            po: employee.po || "",
            address1: employee.address1 || "",
            city: employee.city || "",
            postal: employee.postal || "",
            province_code: province,
            province_name: provinceName,
            tax_pct: String(taxPct),
            subtotal: subtotal.toFixed(2),
            tax: tax.toFixed(2),
            total: total.toFixed(2),
            payment_method: paymentMethod,
            gift_code: giftCode,
            gift_amount: giftAmount.toFixed(2),
            card_amount: cardAmount.toFixed(2),
            date: date,
          },
        });
        await db.execute({
          sql: "UPDATE orders SET stripe_session_id = ? WHERE id = ?",
          args: [session.id, orderId as any],
        });
        return { redirectUrl: session.url, orderNumber };
      } catch (err) {
        console.error("Stripe checkout session failed:", err);
        // Mark the order so a failed handoff isn't left looking like a real,
        // payable order in the admin.
        await db.execute({ sql: "UPDATE orders SET status = 'payment_error' WHERE id = ?", args: [orderId as any] });
        // Surface the actual Stripe reason (e.g. bad key) — the generic message
        // hid why the card step never started.
        return fail(502, { message: `Card payment couldn't start: ${(err as Error)?.message || "unknown error"}` });
      }
    }

    // ---- No card: gift-card-only (deduct now) ----
    if (giftAmount > 0) {
      const ok = await deductGiftCard(db, giftCode, giftAmount);
      if (!ok) {
        // Balance changed between the estimate and now.
        await db.execute({ sql: "UPDATE orders SET status = 'gift_failed' WHERE id = ?", args: [orderId as any] });
        return fail(409, { message: "Gift card balance is no longer sufficient. Please re-check your balance." });
      }
      await db.execute({
        sql: "INSERT INTO gift_card_transactions (code, amount, order_ref) VALUES (?, ?, ?)",
        args: [giftCode, giftAmount, orderNumber],
      });
      await db.execute({ sql: "UPDATE orders SET paid_at = datetime('now') WHERE id = ?", args: [orderId as any] });
    }

    if (apiKey) {
      await sendConfirmationEmail({ apiKey, from: fromAddress, staffAddresses }, buildEmailData());
    } else {
      console.warn("RESEND_API_KEY not configured — order saved but email not sent");
    }

    return { success: true, orderNumber };
  },
  zod$({
    paymentMethod: z.enum(["po", "giftcard", "giftcard_card", "card"]).default("po"),
    device: z.enum(["mobile", "tablet", "desktop"]).optional(),
    giftCardCode: z.string().max(64).optional(),
    employee: z.object({
      name: z.string().min(1).max(120),
      email: z.string().email().max(254).or(z.literal("")),
      phone: z.string().max(40),
      department: z.string().max(120),
      province: z.string().length(2),
      address1: z.string().min(1).max(200),
      city: z.string().min(1).max(120),
      postal: z.string().max(20), // required below
      po: z.string().max(60).optional().default(""),
    }),
    items: z
      .array(
        z.object({
          name: z.string().min(1).max(200),
          sku: z.string().max(40).optional().nullable(),
          color: z.string().max(40).optional().nullable().default(""),
          size: z.string().max(40).optional().nullable().default(""),
          quantity: z.coerce.number().int().min(1).max(999),
          price: z.coerce.number().nonnegative().max(100000),
          waist: z.string().max(20).optional().nullable(),
          length: z.string().max(20).optional().nullable(),
          variant: z.string().max(40).optional().nullable(),
          code: z.string().max(40).optional().nullable(),
          // Logo-feature products: customer's chosen placement + style. Declared
          // here so Zod keeps them (it strips undeclared keys) — they then flow
          // into the confirmation email and the order items JSON.
          logoPosition: z.string().max(60).optional().nullable(),
          logoStyle: z.string().max(40).optional().nullable(),
        }),
      )
      .min(1)
      .max(100),
    date: z.string().min(1).max(40),
    idempotencyKey: z.string().max(80).optional().default(""),
  }),
);

// Menu product titles: drop the model code and, when the product's swatches are
// shown beside it, the trailing colour ("… - Navy", "Hoodie-Black") — the same
// clean-up the product cards do.
function menuItemName(name: string, colors?: string[]): string {
  const n = name.replace(/#\S+/g, "").replace(/\s*[-–]\s*$/, "").trim();
  if (!colors || colors.length === 0) return n;
  const esc = (x: string) => x.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const words = colors.map((c) => (c.startsWith("#") ? colorName(c, "en") : c)).filter(Boolean);
  for (const w of words) {
    const re = new RegExp(`\\s*[-–]\\s*${esc(w)}\\s*$`, "i");
    if (re.test(n)) return n.replace(re, "").trim();
  }
  // A spaced " - Word(s)" tail that isn't one of its swatch names (e.g. a colour
  // the catalog names differently): still a colour label, so drop it.
  const m = n.match(/^(.*\S)\s+[-–]\s+([A-Za-z][A-Za-z /]{1,24})$/);
  return m ? m[1].trim() : n;
}

interface CartItem {
  name: string;
  sku: string;
  category: string;
  size: string;
  color: string;
  quantity: number;
  price: number;
  img: string;
  waist?: string;
  length?: string;
  variant?: string;
  code?: string;
}

export default component$(() => {
  const loc = useLocation();
  const nav = useNavigate();
  // True only on the dedicated /checkout page (the cart + checkout are one
  // page there).
  const isCheckout = useComputed$(() => {
    const p = loc.url.pathname;
    return p === "/checkout" || p === "/checkout/";
  });
  const menuOpen = useSignal(false);
  // Set when the menu closes because a search was committed from inside it, so
  // the scroll-lock release lands on the results (top of the catalog) instead of
  // restoring the scrolled-down position the menu was opened from.
  const menuSearchScrollTop = useSignal(false);
  const savedLocale = useLocaleLoader();
  const locale = useSignal<Locale>(savedLocale.value);

  // EN/FR language toggle (footer on tablet+desktop, menu drawer on mobile).
  // Home → top of the home page; Shop → the catalog (scrolls there on "/",
  // otherwise opens "/" and lands on the products). Other links navigate as usual.
  const goPage = $(async (e: Event, href: string) => {
    const toCatalog = () => requestAnimationFrame(() => requestAnimationFrame(() => {
      const catalog = document.querySelector(".home-catalog");
      if (catalog) fastScrollTo(catalog.getBoundingClientRect().top + window.scrollY - stickyTop() + 2);
    }));
    if (href === "/shop/" && loc.url.pathname === "/shop/") {
      e.preventDefault();
      toCatalog();
    } else if (href === "/" && loc.url.pathname === "/") {
      e.preventDefault();
      fastScrollTo(0);
    }
  });

  const toggleTheme = $(() => {
    const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
    document.documentElement.dataset.theme = next;
    try { localStorage.setItem("sh-theme", next); } catch { /* private mode */ }
  });

  const toggleLocale = $(() => {
    locale.value = locale.value === "en" ? "fr" : "en";
    document.cookie = `${LOCALE_COOKIE}=${locale.value};path=/;max-age=31536000`;
  });

  // Mobile/tablet apparel search lives in the header (not the catalog tab
  // strip). It relays keystrokes to the catalog via an "apparel-search" event.
  const searchOpen = useSignal(false);
  const searchValue = useSignal("");
  // Phones use a shorter search placeholder ("Search...") than desktop
  // ("Search apparel"); placeholder text can't be swapped by CSS, so track the
  // breakpoint here. The mobile search field is hidden until tapped, so there's
  // no flash before this settles.
  const narrowSearch = useSignal(false);
  // The catalog (and therefore search) is only rendered on the home page and
  // the apparel listing — not on product detail or 404 pages.
  // Search shows on the home page, the apparel listing, AND product pages. On a
  // product page there's no catalog mounted, so the first keystroke navigates to
  // the listing (see the input handlers) — the search bar itself stays put in
  // the header the whole time.
  const showSearch = useComputed$(
    () => !loc.url.pathname.startsWith("/privacy") && !loc.url.pathname.startsWith("/checkout"),
  );

  useContextProvider(LocaleContext, locale);

  // Unified secondary-bar state (see SecondaryBarContext). Created here so the
  // shell-level bar and the descendant ProductCatalog share one source of truth.
  const barActiveCat = useSignal("All");
  const barSearchQuery = useSignal("");
  const barSearchOpen = useSignal(false);
  const barVisibleCategories = useSignal<string[]>([]);
  useContextProvider(SecondaryBarContext, {
    activeCat: barActiveCat,
    searchQuery: barSearchQuery,
    searchOpen: barSearchOpen,
    visibleCategories: barVisibleCategories,
  });

  // Cart state. The shell only needs the saved items (for the header's cart
  // button); the cart and checkout themselves live on the /checkout page.
  const cart = useStore<{ items: CartItem[] }>({ items: [] });
  // The order-confirmation dialog below is bound to this.
  const orderSubmitted = useSignal(false);
  const headerScrolled = useSignal(false);
  // True once the catalog tab strip is stuck to the header (always true on the
  // apparel route). Gates the header search icon so it only appears when the
  // tabs are pinned — opening search from there needs no reposition, so the
  // keyboard raises with no flash.
  const tabsStuck = useSignal(false);

  // Load cart from localStorage — eager strategy to ensure it runs immediately
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(
    ({ cleanup }) => {
    const loadCart = () => {
      try {
        const saved = localStorage.getItem(CART_STORAGE_KEY);
        if (saved) {
          cart.items = JSON.parse(saved) as CartItem[];
        } else {
          cart.items = [];
        }
        const count = cart.items.reduce((sum, i: any) => sum + i.quantity, 0);
        document.cookie = `ce_cart_count=${count};path=/;max-age=31536000`;
      } catch { cart.items = []; }
    };
    loadCart();
    window.addEventListener("cart-updated", loadCart);
    cleanup(() => window.removeEventListener("cart-updated", loadCart));
  }, { strategy: 'document-ready' });

  // Listen for open-cart events from child pages
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    // The cart + checkout are one page.
    const handler = () => { nav("/checkout/"); };
    window.addEventListener("open-cart", handler);
    cleanup(() => window.removeEventListener("open-cart", handler));
  }, { strategy: 'document-ready' });

  // Toggle the mobile menu from child pages (the hero cover's menu button) via a
  // custom event, rather than a programmatic click on the header hamburger. The
  // proxy click was fragile — on the home hero the hamburger is display:none /
  // pointer-events:none until the overlay exists, and a not-yet-hydrated first
  // tap could fall through to the content behind it (navigating to a product).
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const handler = () => {
      menuOpen.value = !menuOpen.value;
    };
    window.addEventListener("toggle-menu", handler);
    cleanup(() => window.removeEventListener("toggle-menu", handler));
  }, { strategy: 'document-ready' });

  // Settle the header's scroll-dependent state before the new route renders.
  // Qwik commits the DOM and sets the scroll to the top in one synchronous
  // block (see viewTransition={false} in root.tsx), so the new route's first
  // frame is at the top — but --tabs-stuck (which gates the search button) and
  // --hero-visible are driven by these signals, and if they were only updated
  // in the post-paint scroll handler below they'd be a frame stale.
  // Do NOT scroll here: this runs before the DOM swap, so it would drag the
  // page you're leaving up to the top while it's still on screen.
  useTask$(({ track }) => {
    const path = track(() => loc.url.pathname);
    // The catalog strip is sticky from the top of the apparel route, so its
    // tabs are pinned there from the first frame.
    tabsStuck.value = !path.startsWith("/privacy") && !path.startsWith("/checkout");
    headerScrolled.value = false;
    if (isBrowser) document.documentElement.classList.remove("scrolled");
  });

  // Sticky header on scroll (mobile landing page)
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup, track }) => {
    track(() => loc.url.pathname);
    // Where the strip pins, read from the strip itself rather than a table of
    // per-breakpoint header heights. Those were 64/67/66 literals, and they
    // silently desynced the moment the header's height changed: --wt-header-h
    // is built from the bar + seam + top padding, so widening any of them moves
    // the pin, and the strip then rests one or two pixels BELOW the number this
    // compared against. The test never passed, --tabs-stuck never got set, and
    // the search button (gated on it in global.css) stopped appearing on the
    // home route. The strip's own resolved `top` is the pin by definition.
    const stickyTop = (strip: Element) => {
      const top = parseFloat(getComputedStyle(strip).top);
      return Number.isFinite(top) ? top : 64;
    };
    const onScroll = () => {
      headerScrolled.value = window.scrollY > 60;
      document.documentElement.classList.toggle("scrolled", window.scrollY > 60);
      // Search icon appears only once the catalog tab strip is stuck; always
      // available on the apparel route (tabs sticky from the top).
      if ((!loc.url.pathname.startsWith("/privacy") && !loc.url.pathname.startsWith("/checkout"))) {
        tabsStuck.value = true;
      } else {
        const strip = document.querySelector(".home-catalog__header");
        tabsStuck.value = !!strip && strip.getBoundingClientRect().top <= stickyTop(strip) + 1;
      }
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
    cleanup(() => window.removeEventListener("scroll", onScroll));
  }, { strategy: 'document-ready' });

  // Header search: close when clicking anywhere outside it; clear + close it
  // whenever the category changes (tab bar or menu drawer). Mirrors cm.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const onDocClick = (e: MouseEvent) => {
      if (!searchOpen.value) return;
      const target = e.target as HTMLElement | null;
      if (!target) return;
      if (target.closest(".site-header__search") || target.closest(".site-header__search-btn")) return;
      // Outside click closes the bar but KEEPS the filtered results. The search
      // is only reset by a tab/category change or a route change.
      searchOpen.value = false;
    };
    // Category change clears the header input and closes it. The catalog already
    // resets its own filter/active tab, so we must NOT re-dispatch apparel-search
    // here (that would override the newly selected category).
    const onCategoryChange = () => {
      searchValue.value = "";
      searchOpen.value = false;
    };
    document.addEventListener("click", onDocClick);
    window.addEventListener("select-category", onCategoryChange);
    window.addEventListener("apparel-search-clear", onCategoryChange);
    cleanup(() => {
      document.removeEventListener("click", onDocClick);
      window.removeEventListener("select-category", onCategoryChange);
      window.removeEventListener("apparel-search-clear", onCategoryChange);
    });
  }, { strategy: 'document-ready' });

  // Track the phone breakpoint so the header search can use a shorter
  // placeholder there ("Search..." vs "Search apparel").
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const update = () => { narrowSearch.value = window.innerWidth <= 600; };
    update();
    window.addEventListener("resize", update);
    cleanup(() => window.removeEventListener("resize", update));
  }, { strategy: 'document-ready' });

  // Lock scroll when menu is open
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    track(() => menuOpen.value);
    if (menuOpen.value) {
      const scrollY = window.scrollY;
      document.body.style.position = "fixed";
      document.body.style.top = `-${scrollY}px`;
      document.body.style.left = "0";
      document.body.style.right = "0";
      document.body.style.overflow = "hidden";
    } else {
      const scrollY = Math.abs(parseInt(document.body.style.top || "0", 10));
      document.body.style.cssText = "";
      if (menuSearchScrollTop.value) {
        // Search committed from the menu: don't restore the pre-menu scroll —
        // land on the results at the top of the catalog (below the sticky
        // header/tab bar). Deferred a frame so it runs after the body is
        // unlocked (scrollTo is a no-op while body is position:fixed).
        menuSearchScrollTop.value = false;
        requestAnimationFrame(() => {
          const catalog = document.querySelector(".home-catalog") as HTMLElement | null;
          if (catalog) {
            const headerH = window.innerWidth < 601 ? 64 : window.innerWidth <= 1024 ? 67 : 66;
            const top = catalog.getBoundingClientRect().top + window.scrollY - headerH;
            window.scrollTo({ top: Math.max(top, 0), behavior: "instant" });
          } else {
            window.scrollTo({ top: 0, behavior: "instant" });
          }
        });
      } else {
        window.scrollTo({ top: scrollY, behavior: "instant" });
      }
    }
  }, { strategy: 'document-ready' });

  // Back/forward should land at the top too — you left the catalog from a
  // product, so you come back to the top of it.
  //
  // Qwik City restores the scroll position it saved on the history entry, at
  // the moment it commits the new DOM. Correcting that afterwards would mean a
  // visible jump, so instead zero the entry's saved position while the popstate
  // is still in flight: Qwik reads it later (once the route's data has loaded)
  // and scrolls to the top as part of the same atomic swap.
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ cleanup }) => {
    const onPopState = () => {
      const state = history.state || {};
      const scroll = state._qCityScroll;
      history.replaceState({ ...state, _qCityScroll: { ...(scroll || {}), x: 0, y: 0 } }, "");
    };
    window.addEventListener("popstate", onPopState);
    cleanup(() => window.removeEventListener("popstate", onPopState));
  }, { strategy: 'document-ready' });

  // Close the search bar on navigation. We do NOT clear the search
  // filter here — closing the bar (click-away, scroll, X, nav) keeps the
  // searched items, matching cm. The filter only resets on a tab/category
  // change (see onCategoryChange) or because a cross-route nav remounts the
  // catalog fresh.
  // Only close on a REAL path change. A routeAction submit (order submit, etc.)
  // re-runs this task with the SAME pathname.
  const prevPath = useSignal<string | null>(null);
  // eslint-disable-next-line qwik/no-use-visible-task
  useVisibleTask$(({ track }) => {
    const p = track(() => loc.url.pathname);
    if (prevPath.value !== null && prevPath.value !== p) {
      searchOpen.value = false;
    }
    prevPath.value = p;
  }, { strategy: 'document-ready' });


  return (
    <>
      {/* Retired mobile/tablet "coming soon" gate, hidden by CSS. Kept only because
          global.css still keys page overflow off it at <=999px
          (`html:has(.mobile-coming-soon), body:has(.mobile-coming-soon) { overflow: visible }`),
          which overrides root.tsx's `html{overflow-y:scroll}`. Drop it together with that rule. */}
      <div class="mobile-coming-soon" role="dialog" aria-label="Under maintenance">
        <div class="mobile-coming-soon__inner">
          <div class="mobile-coming-soon__brand brand-cluster">
            <img class="brand-cluster__logo" src="/sh/logo-600.webp" alt="The Safety House" width="600" height="73" />
          </div>
          <h1 class="mobile-coming-soon__title">Mobile &amp; Tablet<br />Coming Soon</h1>
        </div>
      </div>

      <header class={`site-header site-header--white site-header--gift ${tabsStuck.value ? "site-header--tabs-stuck" : ""} ${searchOpen.value ? "site-header--search-open" : ""} ${isCheckout.value ? "site-header--cart-open" : ""}`}>
        <div class="site-header__inner">
          <Link
            href="/"
            class="site-header__logo brand-cluster brand-cluster--small"
            onClick$={(e) => {
              // Already on the catalog home: clicking the logo resets the active
              // collection back to "All" (rather than a no-op navigation to the
              // same route that leaves a specific category selected).
              if (loc.url.pathname === "/") {
                e.preventDefault();
                window.dispatchEvent(new CustomEvent("select-category", { detail: "All" }));
                window.scrollTo({ top: 0, behavior: "instant" });
              }
            }}
          >
            <img class="brand-cluster__logo" src="/sh/logo-600.webp" alt="The Safety House" width="600" height="73" />
          </Link>
          <nav class="sh-nav" aria-label={locale.value === "fr" ? "Le magasin" : "The store"}>
            {SITE_PAGES.map((pg) => (
              <Link key={pg.href} href={pg.href}
                class={(pg.href === "/" ? loc.url.pathname === "/" : pg.href === "/shop/" ? (loc.url.pathname === "/shop/" || /^\/[A-Z]{2}-\d+\/?$/.test(loc.url.pathname)) : loc.url.pathname.startsWith(pg.href)) ? "active" : ""}
                onClick$={(e) => goPage(e, pg.href)}>{locale.value === "fr" ? pg.fr : pg.en}</Link>
            ))}
          </nav>
          <nav class="site-header__nav">
            {/* Dev server only: the note button stands in for search. */}
            {import.meta.env.DEV && (
              <button type="button" class="site-header__search-btn dn-trigger" data-dn="start" aria-label="Leave a note on this page">
                <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
                  <path d="M4 20h4l10.5-10.5a2.8 2.8 0 0 0-4-4L4 16v4z" /><path d="M13.5 6.5l4 4" />
                </svg>
              </button>
            )}
            {!import.meta.env.DEV && showSearch.value && (
              <button class="site-header__search-btn" onClick$={[
                // FIRST-TAP FOCUS FIX: iOS/iPadOS only raise the keyboard + caret
                // for a focus() made synchronously inside the tap. A regular $()
                // handler is lazy-loaded, so on the first tap its chunk is fetched
                // before it runs and the focus lands after the gesture — the field
                // opened without a caret and needed a second tap. sync$ runs
                // inline with no fetch: reveal the field (same class the signal
                // sets) and focus it here; the $() handler below does the rest.
                sync$((_: Event, btn: HTMLElement) => {
                  const header = btn.closest(".site-header");
                  header?.classList.add("site-header--search-open");
                  const input = header?.querySelector(".site-header__search-input") as HTMLInputElement | null;
                  input?.focus({ preventScroll: true });
                }),
                $(() => {
                const header = document.querySelector(".site-header") as (HTMLElement & { __pin?: (() => void) | null }) | null;
                const catalog = document.querySelector(".home-catalog") as HTMLElement | null;
                const headerH = stickyTop();
                const stickyPos = catalog ? catalog.getBoundingClientRect().top + window.scrollY - headerH + 2 : 0;
                // FLASH FIX: on the home page, before the catalog tabs have scrolled
                // into their sticky position, opening the search animates the hero
                // header in at the same instant the catalog jumps — a visible flash.
                // A category-tab click in that same state repositions cleanly, so we
                // mirror it: scroll the catalog under the tabs FIRST (which lets the
                // header settle via the scroll listener), THEN open the search once
                // it's pinned. In every other state nothing repositions, so we open
                // synchronously (keeps the mobile keyboard opening on the first tap).
                const needsReposition = !!catalog && (loc.url.pathname === "/" || loc.url.pathname === "/shop/") && window.scrollY < stickyPos - 1;
                const open = () => {
                  searchOpen.value = true;
                  header?.classList.add("site-header--search-open");
                  // Reposition here only when we didn't already do it above,
                  // and ONLY to pull the catalog UP to the bar when it sits
                  // below it. Previously this scrolled to `top` unconditionally,
                  // which yanked the page upward whenever the user opened search
                  // already scrolled past the pinned position — the visible
                  // "shift" on open. When already pinned (or scrolled past), the
                  // header search field and sticky tabs are already in place, so
                  // no scroll is needed.
                  // "Already pinned" is the --tabs-stuck state, so test THAT
                  // rather than re-deriving the pinned scroll position. The
                  // derived `top` carries a +2 fudge and uses stickyTop(),
                  // which drifts from the header's real height — so on a route
                  // whose strip is always stuck (/) the comparison read
                  // "a few px short" even when the catalog sat exactly under the
                  // bar, and every open nudged the page ~6px. That nudge was the
                  // shift around the tab strip.
                  const alreadyPinned = !!header?.classList.contains("site-header--tabs-stuck");
                  if (!needsReposition && catalog && !alreadyPinned) {
                    const top = catalog.getBoundingClientRect().top + window.scrollY - headerH;
                    // Only reposition for a MEANINGFUL gap. stickyTop() drifts a
                    // few px from the header's real height, so with the old +2
                    // fudge and a 1px threshold every open nudged the page ~5px
                    // even when the catalog already sat under the bar (the visible
                    // shift on /, where the strip is always pinned). An
                    // 8px threshold absorbs that drift; genuine repositions (the
                    // hero's full height) are far larger and still fire.
                    if (window.scrollY < top - 8) window.scrollTo({ top, behavior: "instant" });
                  }
                  window.dispatchEvent(new CustomEvent("apparel-search-open"));
                  // preventScroll stops the browser from scroll-jumping the field
                  // into view.
                  const input = document.querySelector(".site-header__search-input") as HTMLInputElement | null;
                  input?.focus({ preventScroll: true });
                  // Keep the fixed header visible over the keyboard by pinning it to
                  // the visual viewport (iOS reports the keyboard offset via the
                  // viewport "scroll" event).
                  const vvp = window.visualViewport;
                  if (vvp && header && (loc.url.pathname === "/" || loc.url.pathname === "/shop/")) {
                    header.__pin?.();
                    // Self-tears down once the search closes (via any path), so we
                    // don't leak the pin and move the header when typing elsewhere.
                    const pin = () => {
                      if (!searchOpen.value) { header.__pin?.(); return; }
                      header.style.top = `${vvp.offsetTop}px`;
                    };
                    pin();
                    vvp.addEventListener("resize", pin);
                    vvp.addEventListener("scroll", pin);
                    header.__pin = () => {
                      vvp.removeEventListener("resize", pin);
                      vvp.removeEventListener("scroll", pin);
                      header.style.top = "";
                      header.__pin = null;
                    };
                  }
                  // Close the search on the first scroll/drag (any contact), tearing
                  // down the pin so scrolling is smooth.
                  const onTouchMove = () => { header?.__pin?.(); input?.blur(); searchOpen.value = false; };
                  window.addEventListener("touchmove", onTouchMove, { passive: true, once: true });
                };
                if (needsReposition) {
                  // Reposition first (like a tab click), then open once it settles
                  // — no flash.
                  window.scrollTo({ top: stickyPos, behavior: "instant" });
                  requestAnimationFrame(() => requestAnimationFrame(open));
                } else {
                  open();
                }
              })]} aria-label="Search apparel">
                <span class="site-header__search-label">{t("search.placeholder", locale.value)}</span>
                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
              </button>
            )}
            {/* EN/FR toggle lives in the footer. The cart button opens the
                checkout page (cart + checkout are one page); on it, it goes back. */}
            <button class={`cart-btn ${cart.items.length > 0 ? "cart-btn--active" : ""}`} onClick$={() => { nav(isCheckout.value ? "/" : "/checkout/"); }}>
              <span class="cart-btn__label cart-btn__label-full">{t("cart.mycart", locale.value)}</span>
              <span class="cart-btn__label-short">{t("cart.short", locale.value)}</span>
              <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="9" cy="21" r="1"/><circle cx="20" cy="21" r="1"/><path d="M1 1h4l2.68 13.39a2 2 0 002 1.61h9.72a2 2 0 002-1.61L23 6H6"/></svg>
              <span class={`cart-btn__dot ${cart.items.length > 0 ? "cart-btn__dot--visible" : ""}`} />
            </button>
            {/* Search field lives INSIDE the nav, BEFORE the hamburger. On tablet
                it absolutely overlays the nav (the buttons stay visibility:hidden
                to hold the width → no shift); on mobile it's an in-flow flex
                field that fills up to the hamburger (which stays at the far
                right). */}
            {showSearch.value && (
              <div class="site-header__search">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><path d="M21 21l-4.35-4.35"/></svg>
                <input
                  type="text"
                  class="site-header__search-input"
                  aria-label="Search apparel"
                  placeholder={narrowSearch.value ? "" : t("search.placeholder", locale.value)}
                  value={searchValue.value}
                  onInput$={(_, el) => {
                    searchValue.value = el.value;
                    // Live-filter only when the catalog GRID is the current view.
                    // The catalog stays mounted on a product page (PDP mode), so a
                    // "is .home-catalog present" check is true there too and would
                    // move the sidebar while the grid isn't even shown. Gate on the
                    // route instead (grid == home "/"); on a PDP, typing only fills
                    // the field — nothing moves until Enter (see below).
                    if (loc.url.pathname.replace(/\/+$/, "") === "") {
                      window.dispatchEvent(new CustomEvent("apparel-search", { detail: el.value }));
                    }
                  }}
                  onKeyDown$={(e, el) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      // Close the menu takeover so the filtered products are visible
                      // (searching from inside the open menu otherwise did nothing).
                      // Flag the close as a search commit so the scroll-lock release
                      // lands on the results instead of restoring the scrolled-down
                      // position the menu was opened at.
                      menuSearchScrollTop.value = true;
                      menuOpen.value = false;
                      if (loc.url.pathname.replace(/\/+$/, "") === "") {
                        // On the grid: commit the live-filtered results in place.
                        window.dispatchEvent(new CustomEvent("apparel-search", { detail: el.value }));
                        window.dispatchEvent(new CustomEvent("apparel-search-commit"));
                      } else {
                        // On a product page: apply the search to the catalog (kept
                        // mounted by the shared shell) FIRST, then swap to the grid
                        // so it opens straight on the results. A ?q= navigation
                        // wouldn't work here — the mount-time query handler doesn't
                        // re-run when the already-mounted catalog switches out of
                        // PDP mode, which left the first Enter showing the previous
                        // category and needing a second Enter.
                        window.dispatchEvent(new CustomEvent("apparel-search", { detail: el.value }));
                        window.dispatchEvent(new CustomEvent("apparel-search-commit"));
                        nav("/shop/");
                      }
                    }
                    if (e.key === "Escape") { searchValue.value = ""; window.dispatchEvent(new CustomEvent("apparel-search", { detail: "" })); searchOpen.value = false; }
                  }}
                />
                <button class="site-header__search-close" aria-label="Close search" onClick$={() => { searchOpen.value = false; }}>
                  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
                </button>
              </div>
            )}
            <button class={`hamburger-btn ${menuOpen.value ? "hamburger-btn--open" : ""}`} onClick$={() => { menuOpen.value = !menuOpen.value; }} aria-label={menuOpen.value ? "Close menu" : "Menu"}>
              {menuOpen.value ? (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6L6 18"/><path d="M6 6l12 12"/></svg>
              ) : (
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 12h18"/><path d="M3 6h18"/><path d="M3 18h18"/></svg>
              )}
            </button>
          </nav>
        </div>
      </header>

      {/* Mobile Nav Drawer */}
      {menuOpen.value && (
        <div class="nav-drawer-overlay" onClick$={() => (menuOpen.value = false)}>
          <nav class="nav-drawer" onClick$={(e) => e.stopPropagation()}>
            {/* Orange strip at the top of the menu takeover — the same "sign" bar
                the catalog tabs, breadcrumb and cart header use. The close (X) is
                the header hamburger, which toggles to an X while the menu is open
                (like the cart button), so this strip carries no redundant close. */}
            <div class="nav-drawer__header">
              <Link href="/" class="nav-drawer__title" onClick$={() => { menuOpen.value = false; requestAnimationFrame(() => window.scrollTo(0, 0)); }}>
                {t("nav.home", locale.value)}
              </Link>
              {/* Language toggle in the middle of the bar — an inline icon + FR/EN
                  styled like the logout (no button chrome), not a pill button. */}
              <button type="button" class="nav-drawer__header-logout nav-drawer__header-locale" onClick$={toggleLocale} aria-label="Toggle language">
                <span>{locale.value === "en" ? "FR" : "EN"}</span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="2" y1="12" x2="22" y2="12"/><path d="M12 2a15.3 15.3 0 014 10 15.3 15.3 0 01-4 10 15.3 15.3 0 01-4-10 15.3 15.3 0 014-10z"/></svg>
              </button>
            </div>
            <div class="nav-drawer__links">
              {(() => {
                // Derived from the category list the catalog publishes to
                // SecondaryBarContext (barVisibleCategories) — so the menu's
                // categories always match the tab bar, and a category with no
                // products drops out here too. "All" is the tab bar's show-everything pill, not a
                // drawer section, so it's filtered out. Icons + labels come from
                // the same shared source the tabs use (CATEGORY_ICONS /
                // categoryLabel), so the two can never drift apart.
                // The menu browses by group, like the sidebar: each group opens to
                // "All <group>" plus its categories.
                const NAV_CATS = CATEGORY_GROUPS
                  .map((g) => ({ cat: g.key, icon: CATEGORY_ICONS[g.key] || "", label: categoryLabel(g.key, locale.value), cats: g.cats }));
                const catMatches = (pCat: string, tabCat: string) =>
                  tabCat === "Footwear"
                    ? (pCat === "Safety Boots" || pCat === "Safety Shoes")
                    : pCat === tabCat;
                // If the menu is opened from a product page (/<sku>/), pre-open the
                // accordion on that product's category so the drawer lands already
                // focused where the user is (the open item gets the green selected
                // state too). The drawer is re-created each time it opens, so this
                // initial value is recomputed per open. Collapses to the tab-bar
                // category: footwear SKUs map to the "Footwear" section.
                const pdpSku = loc.url.pathname.replace(/^\/+|\/+$/g, "");
                const pdpProduct = pdpSku ? allProducts.find((p) => p.sku === pdpSku) : undefined;
                const pdpTabCat = pdpProduct
                  ? (pdpProduct.category === "Safety Boots" || pdpProduct.category === "Safety Shoes"
                      ? "Footwear"
                      : pdpProduct.category)
                  : undefined;
                const openCat = pdpTabCat ? groupOf(pdpTabCat)?.key : undefined;
                return (
                  <Accordion.Root class="nav-drawer__accordion" collapsible value={openCat}>
                    {NAV_CATS.map((c) => {
                      return (
                        <Accordion.Item key={c.cat} value={c.cat} class="nav-drawer__cat">
                          <Accordion.Header as="h3">
                            <Accordion.Trigger class="nav-drawer__cat-trigger">
                              {/* When the category is already expanded, clicking
                                  the name navigates to the full category view
                                  (all products) instead of collapsing. When
                                  collapsed, the click bubbles to the trigger and
                                  expands the accordion as usual. */}
                              <span
                                class="nav-drawer__cat-label"
                                onClick$={async (e, el) => {
                                  const trigger = el.closest(".nav-drawer__cat-trigger");
                                  if (trigger?.hasAttribute("data-open")) {
                                    e.stopPropagation();
                                    menuOpen.value = false;
                                    window.dispatchEvent(new CustomEvent("select-category", { detail: c.cat }));
                                    await nav(`/shop/#${catSlug(c.cat)}`);
                                  }
                                }}
                              >
                                <span class="nav-drawer__cat-icon" dangerouslySetInnerHTML={c.icon} />
                                {c.label}
                              </span>
                              <svg class="nav-drawer__cat-chevron" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"/></svg>
                            </Accordion.Trigger>
                          </Accordion.Header>
                          <Accordion.Content class="nav-drawer__cat-content">
                            {[c.cat, ...(c.cats.length > 1 ? c.cats : [])].map((x) => (
                              <a
                                key={x}
                                href={`/shop/#${catSlug(x)}`}
                                class="nav-drawer__cat-item sh-drawer-sub"
                                onClick$={(e) => {
                                  if (loc.url.pathname === "/shop/") e.preventDefault();
                                  menuOpen.value = false;
                                  window.dispatchEvent(new CustomEvent("select-category", { detail: x }));
                                  requestAnimationFrame(() => requestAnimationFrame(() => {
                                    const catalog = document.querySelector(".home-catalog");
                                    if (catalog) window.scrollTo({ top: catalog.getBoundingClientRect().top + window.scrollY - stickyTop() + 2, behavior: "instant" });
                                  }));
                                }}
                              >
                                <span class="nav-drawer__cat-item-name">
                                  {x === c.cat ? (locale.value === "fr" ? `Tout — ${c.label}` : `All ${c.label}`) : categoryLabel(x, locale.value)}
                                </span>
                              </a>
                            ))}
                          </Accordion.Content>
                        </Accordion.Item>
                      );
                    })}
                  </Accordion.Root>
                );
              })()}
            </div>
            <nav class="sh-drawer-pages" aria-label={locale.value === "fr" ? "Le magasin" : "The store"}>
              {SITE_PAGES.map((pg) => (
                <Link key={pg.href} href={pg.href} onClick$={(e) => { menuOpen.value = false; goPage(e, pg.href); }}>{locale.value === "fr" ? pg.fr : pg.en}</Link>
              ))}
            </nav>
          </nav>
        </div>
      )}

      <main>
        <Slot />
      </main>

      <footer class="sh-footer">
        <div class="sh-footer__inner">
          <div class="sh-footer__brand">
            <img class="sh-footer__logo" src="/sh/logo-600.webp" alt="The Safety House" width="600" height="73" loading="lazy" />
            <p class="sh-footer__blurb">{locale.value === "fr"
              ? "Vêtements de travail, chaussures de sécurité CSA et broderie sur place, à Ottawa."
              : "Workwear, CSA safety footwear and in-house embroidery, in Ottawa."}</p>
            <div class="sh-footer__social">
              <a href="https://www.instagram.com/thesafetyhouse/" target="_blank" rel="noopener noreferrer" aria-label="Instagram">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="2" width="20" height="20" rx="5" /><path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" /><line x1="17.5" y1="6.5" x2="17.51" y2="6.5" /></svg>
              </a>
              <a href="https://www.facebook.com/thesafetyhouse/" target="_blank" rel="noopener noreferrer" aria-label="Facebook">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M18 2h-3a5 5 0 0 0-5 5v3H7v4h3v8h4v-8h3l1-4h-4V7a1 1 0 0 1 1-1h3z" /></svg>
              </a>
            </div>
          </div>
          <nav class="sh-footer__col" aria-label={locale.value === "fr" ? "Boutique" : "Shop"}>
            <h2 class="sh-footer__title">{locale.value === "fr" ? "Boutique" : "Shop"}</h2>
            {CATEGORY_GROUPS.map((g) => g.key).map((cat) => (
              <Link key={cat} href={`/shop/#${catSlug(cat)}`} onClick$={(e) => { if (loc.url.pathname === "/shop/") { e.preventDefault(); } window.dispatchEvent(new CustomEvent("select-category", { detail: cat })); const headerH = stickyTop(); const catalog = document.querySelector('.home-catalog'); if (catalog) { const top = catalog.getBoundingClientRect().top + window.scrollY - headerH + 2; window.scrollTo({ top, behavior: 'instant' }); } }}>{categoryLabel(cat, locale.value)}</Link>
            ))}
          </nav>
          <nav class="sh-footer__col" aria-label={locale.value === "fr" ? "Le magasin" : "The store"}>
            <h2 class="sh-footer__title">{locale.value === "fr" ? "À propos" : "About"}</h2>
            <Link href="/about/">{locale.value === "fr" ? "À propos" : "About us"}</Link>
            <Link href="/faq/">{locale.value === "fr" ? "Questions fréquentes" : "Questions & answers"}</Link>
            <Link href="/gift-cards/">{locale.value === "fr" ? "Cartes-cadeaux" : "Gift cards"}</Link>
            <Link href="/accessibility/">{locale.value === "fr" ? "Accessibilité" : "Accessibility"}</Link>
            <Link href="/privacy/">{t("footer.privacypolicy", locale.value)}</Link>
          </nav>
          <div class="sh-footer__col">
            <h2 class="sh-footer__title">{locale.value === "fr" ? "Nous joindre" : "Contact"}</h2>
            <address class="sh-footer__address">595 West Hunt Club Road<br />Nepean, ON K2G 5X6</address>
            <a href="tel:+16132246804">613-224-6804</a>
            <a href="mailto:info@safetyhouse.ca">info@safetyhouse.ca</a>
            <Link href="/contact/">{locale.value === "fr" ? "Heures d’ouverture" : "Store hours"}</Link>

          </div>
          <img class="sh-footer__mule" src="/sh/stubbornly-different-320.webp" alt="Stubbornly Different" width="320" height="400" loading="lazy" />
        </div>
        <div class="sh-footer__base">
          <span>© {new Date().getFullYear()} The Safety House</span>
          <span class="sh-footer__prefs">
            <button type="button" class="sh-footer__locale" onClick$={toggleLocale} aria-label="Toggle language">{locale.value === "en" ? "Français" : "English"}</button>
            <button type="button" class="sh-footer__locale sh-footer__theme" onClick$={toggleTheme}>
              <span class="sh-theme-label--light">{locale.value === "fr" ? "Mode sombre" : "Dark mode"}</span>
              <span class="sh-theme-label--dark">{locale.value === "fr" ? "Mode clair" : "Light mode"}</span>
            </button>
          </span>
        </div>
      </footer>

      {/* Order Confirmation */}
      <Modal.Root bind:show={orderSubmitted} closeOnBackdropClick={true}>
        <Modal.Panel class="modal-overlay">
          <div class="modal order-confirm">
            <div class="order-confirm__badge" aria-hidden="true">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>
            </div>
            <h2 class="order-confirm__title">{t("order.title", locale.value)}</h2>
            <p class="order-confirm__text">{t("order.text", locale.value)}</p>
            {/* Plain <a> (full page load), not <Link>: this modal lives in the
                persistent layout, so an SPA nav would leave orderSubmitted=true
                and the success modal stuck open. A real navigation re-mounts the
                app and clears the flag. */}
            <a href="/" class="btn btn--primary order-confirm__btn">{t("order.continue", locale.value)}</a>
          </div>
        </Modal.Panel>
      </Modal.Root>
    </>
  );
});
