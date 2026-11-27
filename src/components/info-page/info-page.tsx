import { component$, Slot } from "@builder.io/qwik";

/**
 * Shared frame for the store's information pages (About, Contact, FAQ,
 * Accessibility): a denim title band with gold topstitch, then a readable
 * content column on paper.
 */
export const InfoPage = component$<{ title: string; lede?: string }>(({ title, lede }) => (
  <article class="sh-page">
    <header class="sh-page__band">
      <h1 class="sh-page__title">{title}</h1>
      {lede && <p class="sh-page__lede">{lede}</p>}
    </header>
    <div class="sh-page__body">
      <Slot />
    </div>
  </article>
));

export const STORE = {
  phone: "613-224-6804",
  tel: "tel:+16132246804",
  email: "info@safetyhouse.ca",
  street: "595 West Hunt Club Road",
  city: "Nepean, ON K2G 5X6",
  map: "https://www.google.com/maps/search/?api=1&query=595+West+Hunt+Club+Road+Nepean+ON+K2G+5X6",
};

export const HOURS: { en: string; fr: string; hours: { en: string; fr: string } }[] = [
  { en: "Monday", fr: "Lundi", hours: { en: "8:30 AM – 6:00 PM", fr: "8 h 30 – 18 h" } },
  { en: "Tuesday", fr: "Mardi", hours: { en: "8:30 AM – 6:00 PM", fr: "8 h 30 – 18 h" } },
  { en: "Wednesday", fr: "Mercredi", hours: { en: "8:30 AM – 6:00 PM", fr: "8 h 30 – 18 h" } },
  { en: "Thursday", fr: "Jeudi", hours: { en: "8:30 AM – 7:00 PM", fr: "8 h 30 – 19 h" } },
  { en: "Friday", fr: "Vendredi", hours: { en: "8:30 AM – 6:00 PM", fr: "8 h 30 – 18 h" } },
  { en: "Saturday", fr: "Samedi", hours: { en: "9:00 AM – 4:00 PM", fr: "9 h – 16 h" } },
  { en: "Sunday", fr: "Dimanche", hours: { en: "Closed", fr: "Fermé" } },
];
