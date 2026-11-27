import { component$, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { InfoPage, STORE } from "../../components/info-page/info-page";

const FAQ: { q: { en: string; fr: string }; a: { en: string; fr: string } }[] = [
  {
    q: { en: "Where is the store?", fr: "Où se trouve le magasin?" },
    a: {
      en: "595 West Hunt Club Road in Nepean, Ontario (K2G 5X6). It’s easy to find, with plenty of parking.",
      fr: "Au 595, chemin West Hunt Club, à Nepean (Ontario) K2G 5X6. Facile à trouver, avec beaucoup de stationnement.",
    },
  },
  {
    q: { en: "What are your hours?", fr: "Quelles sont vos heures d’ouverture?" },
    a: {
      en: "Monday to Wednesday 8:30 AM – 6:00 PM, Thursday 8:30 AM – 7:00 PM, Friday 8:30 AM – 6:00 PM, Saturday 9:00 AM – 4:00 PM, closed Sunday. December Sundays 10:00 AM – 4:00 PM. Closed on long weekends.",
      fr: "Du lundi au mercredi de 8 h 30 à 18 h, le jeudi de 8 h 30 à 19 h, le vendredi de 8 h 30 à 18 h, le samedi de 9 h à 16 h, fermé le dimanche. Les dimanches de décembre de 10 h à 16 h. Fermé les longues fins de semaine.",
    },
  },
  {
    q: { en: "Which safety footwear brands do you carry?", fr: "Quelles marques de chaussures de sécurité offrez-vous?" },
    a: {
      en: "A wide range of CSA-approved footwear, including Vismo, Timberland PRO, Red Wing, Blundstone, Canada West, Redback, Muck, Royer, Dunlop, Baffin, Terra, Keen and Swat.",
      fr: "Un vaste choix de chaussures approuvées CSA, dont Vismo, Timberland PRO, Red Wing, Blundstone, Canada West, Redback, Muck, Royer, Dunlop, Baffin, Terra, Keen et Swat.",
    },
  },
  {
    q: { en: "Which workwear brands do you carry?", fr: "Quelles marques de vêtements de travail offrez-vous?" },
    a: {
      en: "Carhartt, Blåkläder, Tough Duck, Gatts, Red Kap, Orange River, Oberon, Pioneer, Viking, Canada Sportswear (CX2), Stormtech, Big Bill and Dickies.",
      fr: "Carhartt, Blåkläder, Tough Duck, Gatts, Red Kap, Orange River, Oberon, Pioneer, Viking, Canada Sportswear (CX2), Stormtech, Big Bill et Dickies.",
    },
  },
  {
    q: { en: "Do you carry sportswear and casual apparel?", fr: "Offrez-vous des vêtements sport et tout-aller?" },
    a: {
      en: "Yes: Stormtech, Trimark, Gildan, Nike, Adidas, Puma, Champion, Roots, Eddie Bauer, Spyder and many more.",
      fr: "Oui : Stormtech, Trimark, Gildan, Nike, Adidas, Puma, Champion, Roots, Eddie Bauer, Spyder et bien d’autres.",
    },
  },
  {
    q: { en: "Which headwear brands do you carry?", fr: "Quelles marques de couvre-chefs offrez-vous?" },
    a: {
      en: "New Era, Flexfit, Yupoong, OGIO, Cap America and Callaway.",
      fr: "New Era, Flexfit, Yupoong, OGIO, Cap America et Callaway.",
    },
  },
  {
    q: { en: "Do you do embroidery and customisation?", fr: "Faites-vous de la broderie et de la personnalisation?" },
    a: {
      en: "Yes. We do embroidery and transfers in-house, on time and on budget, for companies, schools, teams and organisations.",
      fr: "Oui. Nous faisons la broderie et les transferts sur place, dans les délais et selon votre budget, pour les entreprises, les écoles, les équipes et les organismes.",
    },
  },
  {
    q: { en: "How do I reach you?", fr: "Comment vous joindre?" },
    a: {
      en: `Call ${STORE.phone}, email ${STORE.email}, or visit us on West Hunt Club Road.`,
      fr: `Appelez au ${STORE.phone}, écrivez à ${STORE.email} ou passez nous voir sur le chemin West Hunt Club.`,
    },
  },
];

export default component$(() => {
  const locale = useContext(LocaleContext);
  const L = locale.value === "fr" ? "fr" : "en";
  return (
    <InfoPage
      title={L === "fr" ? "Questions fréquentes" : "Questions & Answers"}
      lede={L === "fr" ? "Ce qu’on nous demande le plus souvent." : "What people ask us most."}
    >
      <div class="sh-faq">
        {FAQ.map((f, i) => (
          <details key={i} class="sh-faq__item" open={i === 0}>
            <summary>{f.q[L]}</summary>
            <p>{f.a[L]}</p>
          </details>
        ))}
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "Questions & Answers — The Safety House",
  meta: [{ name: "description", content: "Store location and hours, the footwear, workwear and headwear brands we carry, and embroidery at The Safety House." }],
};
