import { $, component$, useContext, useSignal } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { Link } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { checkGiftCardBalance } from "../layout";
import { InfoPage, STORE } from "../../components/info-page/info-page";

export default component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  const code = useSignal("");
  const busy = useSignal(false);
  const result = useSignal<{ ok: boolean; balance?: number; name?: string } | null>(null);

  const check = $(async () => {
    const c = code.value.trim();
    if (!c) { result.value = { ok: false }; return; }
    busy.value = true;
    try {
      const v = await checkGiftCardBalance(c);
      result.value = v?.valid
        ? { ok: true, balance: Number(v.balance) || 0, name: `${v.firstName || ""} ${v.lastName || ""}`.trim() }
        : { ok: false };
      // Remember a valid code for this browser tab so checkout applies it automatically.
      try { if (v?.valid) sessionStorage.setItem("mn_gift_code", c); } catch { /* private mode */ }
    } catch {
      result.value = { ok: false };
    } finally { busy.value = false; }
  });

  return (
    <InfoPage
      title={fr ? "Cartes-cadeaux" : "Gift Cards"}
      lede={fr ? "Vérifiez votre solde, puis utilisez votre carte au paiement." : "Check your balance, then use your card at checkout."}
    >
      <div class="sh-gc">
        <section class="sh-contact__card sh-gc__check">
          <h2>{fr ? "Vérifier le solde" : "Check a balance"}</h2>
          <form class="sh-gc__form" preventdefault:submit onSubmit$={check}>
            <label class="sh-gc__label" for="gc-code">{fr ? "Numéro de carte" : "Card number"}</label>
            <div class="sh-gc__row">
              <input
                id="gc-code"
                type="text"
                class="sh-gc__input"
                value={code.value}
                autoComplete="off"
                onInput$={(_, el) => { code.value = el.value; result.value = null; }}
              />
              <button type="submit" class="sh-gc__btn" disabled={busy.value}>
                {busy.value ? (fr ? "Vérification…" : "Checking…") : (fr ? "Vérifier" : "Check balance")}
              </button>
            </div>
          </form>
          <div class="sh-gc__result" aria-live="polite">
            {result.value && (result.value.ok ? (
              <>
                <p class="sh-gc__amount">${(result.value.balance ?? 0).toFixed(2)}</p>
                <p class="sh-gc__meta">
                  {fr ? "disponible" : "available"}{result.value.name ? (fr ? ` — carte de ${result.value.name}` : ` on ${result.value.name}’s card`) : ""}.{" "}
                  {fr ? "Elle sera appliquée automatiquement au paiement." : "It will be applied automatically at checkout."}
                </p>
                <Link class="sh-gc__shop" href="/">{fr ? "Magasiner" : "Shop the store"}</Link>
              </>
            ) : (
              <p class="sh-gc__error">
                {fr ? "Nous ne trouvons pas cette carte, ou elle est inactive. Vérifiez le numéro et réessayez." : "We couldn’t find that card, or it’s inactive. Check the number and try again."}
              </p>
            ))}
          </div>
        </section>
        <section class="sh-prose sh-gc__info">
          <h2>{fr ? "Utiliser une carte" : "Using a card"}</h2>
          <p>
            {fr
              ? "Au paiement, entrez le numéro de votre carte. Si le solde ne couvre pas toute la commande, vous payez le reste par carte de crédit."
              : "Enter your card number at checkout. If the balance doesn’t cover the whole order, you pay the rest by credit card."}
          </p>
          <h2>{fr ? "Une question?" : "Questions?"}</h2>
          <p>
            {fr ? "Appelez-nous au " : "Call us at "}<a href={STORE.tel}>{STORE.phone}</a>
            {fr ? " ou écrivez à " : " or email "}<a href={`mailto:${STORE.email}`}>{STORE.email}</a>.
          </p>
        </section>
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Gift Cards — The Safety House",
  meta: [{ name: "description", content: "Check a Safety House gift card balance and use it at checkout." }],
};
