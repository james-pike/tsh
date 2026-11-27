import type { RequestHandler } from "@builder.io/qwik-city";

/**
 * Site-wide password gate. Every page needs the APP_PASSWORD (set in the
 * Cloudflare Pages environment variables). A correct password at /login/ sets
 * an httpOnly cookie holding a SHA-256 token of the password (never the
 * password itself), so changing APP_PASSWORD signs everyone out.
 *
 * Open without a password: the login page, the Stripe webhook (Stripe has to
 * reach it), and the build assets the login page itself needs.
 * In production, a missing APP_PASSWORD keeps the site closed (fail closed);
 * in local dev it stays open so the site can be worked on.
 */
export const GATE_COOKIE = "tsh_gate";

export async function gateToken(password: string): Promise<string> {
  const data = new TextEncoder().encode(`tsh-gate:${password}`);
  const hash = await crypto.subtle.digest("SHA-256", data);
  return [...new Uint8Array(hash)].map((b) => b.toString(16).padStart(2, "0")).join("");
}

const OPEN = [/^\/login\/?/, /^\/api\/stripe-webhook/, /^\/build\//, /^\/assets\//, /^\/favicon/, /^\/manifest\.json$/, /^\/robots\.txt$/];

export const onRequest: RequestHandler = async ({ env, cookie, url, redirect, next, send }) => {
  if (OPEN.some((r) => r.test(url.pathname))) return next();
  const password = env.get("APP_PASSWORD");
  if (!password) {
    if (import.meta.env.DEV) return next();
    send(503, "Site not configured: set APP_PASSWORD.");
    return;
  }
  if (cookie.get(GATE_COOKIE)?.value === (await gateToken(password))) return next();
  const back = url.pathname.replace(/\/q-data\.json$/, "/") + url.search;
  throw redirect(302, `/login/?next=${encodeURIComponent(back)}`);
};
