import { component$ } from "@builder.io/qwik";
import { Form, routeAction$, useLocation, z, zod$, type DocumentHead } from "@builder.io/qwik-city";
import { GATE_COOKIE, gateToken } from "../plugin@gate";

/** Only same-site paths may be returned to after signing in. */
const safeNext = (n: string | null | undefined) => (n && n.startsWith("/") && !n.startsWith("//") && !n.startsWith("/login") ? n : "/");

export const useGateLogin = routeAction$(
  async ({ password, next }, { env, cookie, redirect, fail, url }) => {
    const expected = env.get("APP_PASSWORD");
    if (!expected) {
      if (import.meta.env.DEV) throw redirect(302, safeNext(next));
      return fail(503, { message: "The site isn’t configured yet." });
    }
    if (password !== expected) {
      await new Promise((r) => setTimeout(r, 600)); // slow down guessing
      return fail(401, { message: "That password isn’t right." });
    }
    cookie.set(GATE_COOKIE, await gateToken(expected), {
      path: "/",
      httpOnly: true,
      secure: url.protocol === "https:",
      sameSite: "lax",
      maxAge: [30, "days"],
    });
    throw redirect(302, safeNext(next));
  },
  zod$({ password: z.string().min(1).max(200), next: z.string().max(500).optional() }),
);

export default component$(() => {
  const login = useGateLogin();
  const loc = useLocation();
  return (
    <main class="sh-gate">
      <div class="sh-gate__card">
        <img class="sh-gate__logo" src="/sh/logo-white.png" alt="The Safety House" width="600" height="73" />
        <h1 class="sh-gate__title">Enter Password</h1>
        <p class="sh-gate__lede">This site is private for now. Enter the password to continue.</p>
        <Form action={login} class="sh-gate__form">
          <input type="hidden" name="next" value={safeNext(loc.url.searchParams.get("next"))} />
          <label class="sh-gate__label" for="gate-pw">Password</label>
          <input id="gate-pw" class="sh-gate__input" type="password" name="password" autoComplete="current-password" required autoFocus />
          {login.value?.failed && <p class="sh-gate__error" role="alert">{(login.value as { message?: string }).message || "That password isn’t right."}</p>}
          <button class="sh-gate__btn" type="submit" disabled={login.isRunning}>{login.isRunning ? "Checking…" : "Enter"}</button>
        </Form>
      </div>
    </main>
  );
});

export const head: DocumentHead = {
  title: "The Safety House",
  meta: [{ name: "robots", content: "noindex, nofollow" }],
};
