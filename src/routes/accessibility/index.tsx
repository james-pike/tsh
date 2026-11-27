import { component$, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { InfoPage, STORE } from "../../components/info-page/info-page";

export default component$(() => {
  const locale = useContext(LocaleContext);
  const fr = locale.value === "fr";
  return (
    <InfoPage title={fr ? "Accessibilité" : "Accessibility"} lede={fr ? "Une expérience d’achat inclusive, en ligne et en magasin." : "An inclusive shopping experience, online and in store."}>
      <div class="sh-prose">
        <h2>{fr ? "Notre engagement" : "Our commitment"}</h2>
        <p>
          {fr
            ? "The Safety House s’engage à offrir un site Web et une expérience d’achat accessibles à toute sa clientèle, y compris aux personnes en situation de handicap. Nous visons les Règles pour l’accessibilité des contenus Web (WCAG) 2.1, niveau AA, et le respect de la Loi sur l’accessibilité pour les personnes handicapées de l’Ontario (LAPHO)."
            : "The Safety House is committed to an accessible website and shopping experience for every customer, including people with disabilities. We aim to meet the Web Content Accessibility Guidelines (WCAG) 2.1 Level AA and to comply with the Accessibility for Ontarians with Disabilities Act (AODA)."}
        </p>
        <h2>{fr ? "Sur ce site" : "On this site"}</h2>
        <ul>
          <li>{fr ? "Navigation complète au clavier, avec un contour de focus visible." : "Full keyboard navigation, with a visible focus outline."}</li>
          <li>{fr ? "Structure de titres et repères pour les lecteurs d’écran." : "Heading structure and landmarks for screen readers."}</li>
          <li>{fr ? "Texte de remplacement pour les images des produits." : "Alternative text on product images."}</li>
          <li>{fr ? "Contrastes conformes au niveau AA, en mode clair comme en mode sombre." : "AA-level contrast in both light and dark mode."}</li>
          <li>{fr ? "Mise en page adaptée à toutes les tailles d’écran." : "Layouts that adapt to every screen size."}</li>
        </ul>
        <h2>{fr ? "En magasin" : "In store"}</h2>
        <p>
          {fr
            ? `Notre magasin au ${STORE.street} est accessible en fauteuil roulant, avec une entrée de plain-pied et des allées larges. Notre équipe se fera un plaisir de vous aider.`
            : `Our store at ${STORE.street} is wheelchair accessible, with ground-level entry and wide aisles. Our staff are happy to help with any accessibility needs.`}
        </p>
        <h2>{fr ? "Vos commentaires" : "Feedback"}</h2>
        <p>
          {fr ? "Un obstacle sur le site ou en magasin? Dites-le-nous : " : "Found a barrier on the site or in the store? Tell us: "}
          <a href={`mailto:${STORE.email}`}>{STORE.email}</a>, <a href={STORE.tel}>{STORE.phone}</a>.
          {fr ? " Nous répondons dans un délai de cinq jours ouvrables." : " We aim to respond within five business days."}
        </p>
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Accessibility — The Safety House",
  meta: [{ name: "description", content: "The Safety House accessibility commitment, online and in store." }],
};
