import { component$, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { InfoPage, STORE } from "../../components/info-page/info-page";

export default component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  return (
    <InfoPage
      title={fr ? "Politique de confidentialité" : "Privacy Policy"}
      lede={fr ? "Ce que nous recueillons quand vous commandez, et pourquoi." : "What we collect when you order, and why."}
    >
      <div class="sh-prose">
        <h2>{fr ? "Votre commande" : "Your order"}</h2>
        <p>
          {fr
            ? "Notre base de données conserve votre nom et le détail de votre commande (articles, montants, mode de paiement). Votre courriel, votre téléphone et votre adresse de livraison n’y sont pas conservés."
            : "Our order database keeps your name and the details of your order (items, amounts, how you paid). Your email, phone number and shipping address are not stored there."}
        </p>
        <h2>{fr ? "Courriels de confirmation" : "Confirmation emails"}</h2>
        <p>
          {fr
            ? "Votre courriel, votre téléphone et votre adresse figurent dans le courriel de confirmation de commande. Ces courriels sont envoyés par un fournisseur tiers ("
            : "Your email, phone number and address appear in the order confirmation email. Those emails are sent by a third-party provider ("}
          <a href="https://resend.com" target="_blank" rel="noopener noreferrer">Resend</a>
          {fr ? ") et conservés jusqu’à 30 jours avant d’être supprimés." : ") and kept for up to 30 days before they are deleted."}
        </p>
        <h2>{fr ? "Paiement" : "Payment"}</h2>
        <p>
          {fr
            ? "Les paiements par carte de crédit sont traités par Stripe. Nous ne voyons jamais et ne conservons jamais votre numéro de carte."
            : "Credit card payments are processed by Stripe. We never see or store your card number."}
        </p>
        <h2>{fr ? "Dans votre navigateur" : "In your browser"}</h2>
        <p>
          {fr
            ? "Votre panier, votre langue et votre choix de mode clair ou sombre sont gardés dans votre navigateur pour vos prochaines visites. Ils ne nous sont pas envoyés."
            : "Your cart, language and light or dark mode choice are kept in your browser for your next visit. They are not sent to us."}
        </p>
        <h2>{fr ? "Questions" : "Questions"}</h2>
        <p>
          {fr ? "Écrivez-nous à " : "Email us at "}<a href={`mailto:${STORE.email}`}>{STORE.email}</a>
          {fr ? " ou appelez au " : " or call "}<a href={STORE.tel}>{STORE.phone}</a>.
        </p>
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Privacy Policy — The Safety House",
  meta: [{ name: "description", content: "What The Safety House collects when you order, and why." }],
};
