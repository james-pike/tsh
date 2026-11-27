import { component$, useContext } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { LocaleContext } from "../../i18n";
import { InfoPage } from "../../components/info-page/info-page";

const SECTIONS = [
  {
    img: "/sh/store-2-1100.webp",
    alt: { en: "The shop floor at The Safety House", fr: "La salle de vente de The Safety House" },
    title: { en: "Who we are", fr: "Qui nous sommes" },
    body: {
      en: [
        "The Safety House focuses on getting the right products to you on time: we use current technology, choose reliable suppliers and keep a staff that knows the gear.",
        "We are a one-stop shop for quality specialised clothing, safety footwear and in-house embroidery.",
      ],
      fr: [
        "The Safety House s’engage à vous fournir les bons produits à temps : des outils à jour, des fournisseurs fiables et une équipe qui connaît l’équipement.",
        "Nous sommes votre guichet unique pour les vêtements spécialisés de qualité, les chaussures de sécurité et la broderie faite sur place.",
      ],
    },
  },
  {
    img: "/sh/embroidery-1100.webp",
    alt: { en: "Embroidery machines in the store", fr: "Les machines à broder du magasin" },
    title: { en: "Apparel supply and embroidery", fr: "Vêtements et broderie" },
    body: {
      en: [
        "We supply and embroider apparel for construction workwear, medical apparel, casual wear and promotional products.",
        "Footwear, protective clothing and safety attire, with personalisation, all in one location.",
      ],
      fr: [
        "Nous fournissons et brodons des vêtements de travail pour la construction, des vêtements médicaux, des vêtements tout-aller et des articles promotionnels.",
        "Chaussures, vêtements de protection et tenues de sécurité, personnalisés, au même endroit.",
      ],
    },
  },
  {
    img: "/sh/boots-1100.webp",
    alt: { en: "A wall of work boots", fr: "Un mur de bottes de travail" },
    title: { en: "The people behind the counter", fr: "L’équipe au comptoir" },
    body: {
      en: [
        "Our management team brings years of experience in the apparel market, with a focus on design, sourcing, promotion and customer support.",
        "From safety gear to school wear, we help you find exactly what you need and give every order personal attention.",
      ],
      fr: [
        "Notre équipe de gestion cumule des années d’expérience dans le vêtement : conception, approvisionnement, promotion et service à la clientèle.",
        "De l’équipement de sécurité aux uniformes scolaires, nous vous aidons à trouver exactement ce qu’il vous faut, avec une attention personnelle pour chaque commande.",
      ],
    },
  },
  {
    img: "/sh/store-3-1100.webp",
    alt: { en: "Hi-vis and workwear racks", fr: "Présentoirs de vêtements haute visibilité" },
    title: { en: "Our promise", fr: "Notre engagement" },
    body: {
      en: [
        "We deliver products that meet your needs through quality, reliability and service. We listen, and we plan ahead so every visit goes the way it should.",
        "We build long-term relationships on respect and fairness, and serve customers across Canada through repeat business and referrals.",
      ],
      fr: [
        "Nous livrons des produits qui répondent à vos besoins grâce à la qualité, à la fiabilité et au service. Nous écoutons et nous prévoyons, pour que chaque visite se passe bien.",
        "Nous bâtissons des relations durables, fondées sur le respect et l’équité, et servons des clients partout au Canada grâce à leur fidélité et à leurs recommandations.",
      ],
    },
  },
];

export default component$(() => {
  const locale = useContext(LocaleContext);
  const L = locale.value === "fr" ? "fr" : "en";
  return (
    <InfoPage
      title={L === "fr" ? "À propos" : "About Us"}
      lede={L === "fr" ? "Vêtements de travail, chaussures de sécurité et broderie, à Nepean." : "Workwear, safety footwear and embroidery, in Nepean."}
    >
      <div class="sh-about">
        {SECTIONS.map((s, i) => (
          <section key={i} class="sh-about__row">
            <img class="sh-about__img" src={s.img} alt={s.alt[L]} width="1100" height="550" loading={i === 0 ? "eager" : "lazy"} decoding="async" />
            <div class="sh-about__text">
              <h2>{s.title[L]}</h2>
              {s.body[L].map((p, j) => <p key={j}>{p}</p>)}
            </div>
          </section>
        ))}
      </div>
    </InfoPage>
  );
});

export const head: DocumentHead = {
  title: "About Us — The Safety House",
  meta: [{ name: "description", content: "The Safety House in Nepean: quality specialised clothing, CSA safety footwear and in-house embroidery." }],
};
