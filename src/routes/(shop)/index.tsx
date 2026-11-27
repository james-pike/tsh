import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";

// The catalog IS the home route. The ProductCatalog shell is rendered by the
// group layout; this entry just provides the route + document head. The catalog
// grid shows because the layout's <Slot/> (this component) is empty.
export default component$(() => {
  return <></>;
});

export const head: DocumentHead = {
  // The first hero slide is the largest paint: fetch it early, at the size the
  // viewport will use.
  links: [
    { rel: "preload", as: "image", href: "/sh/slide-workwear-1440.webp", imagesrcset: "/sh/slide-workwear-900.webp 900w, /sh/slide-workwear-1440.webp 1440w, /sh/slide-workwear-1920.webp 1920w", imagesizes: "(min-width: 1600px) 1600px, 100vw", fetchpriority: "high" } as any,
  ],
  // schema.org LocalBusiness: address, phone and hours for search results.
  scripts: [{
    props: { type: "application/ld+json" },
    script: JSON.stringify({
      "@context": "https://schema.org",
      "@type": "ClothingStore",
      name: "The Safety House",
      description: "Workwear, CSA safety footwear and in-house embroidery.",
      telephone: "+1-613-224-6804",
      email: "info@safetyhouse.ca",
      address: { "@type": "PostalAddress", streetAddress: "595 West Hunt Club Road", addressLocality: "Nepean", addressRegion: "ON", postalCode: "K2G 5X6", addressCountry: "CA" },
      openingHoursSpecification: [
        { "@type": "OpeningHoursSpecification", dayOfWeek: ["Monday", "Tuesday", "Wednesday", "Friday"], opens: "08:30", closes: "18:00" },
        { "@type": "OpeningHoursSpecification", dayOfWeek: "Thursday", opens: "08:30", closes: "19:00" },
        { "@type": "OpeningHoursSpecification", dayOfWeek: "Saturday", opens: "09:00", closes: "16:00" },
      ],
      sameAs: ["https://www.instagram.com/thesafetyhouse/", "https://www.facebook.com/thesafetyhouse/"],
    }),
  }],
  title: "The Safety House — Workwear & Safety Footwear, Ottawa",
  meta: [
    { name: "description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { name: "theme-color", content: "#1a2433" },
    { property: "og:title", content: "The Safety House" },
    { property: "og:description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { property: "og:type", content: "website" },
    { property: "og:image", content: "/sh/store-1600.webp" },
    { name: "twitter:card", content: "summary_large_image" },
    { name: "twitter:title", content: "The Safety House" },
    { name: "twitter:description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { name: "twitter:image", content: "/sh/store-1600.webp" },
  ],
};
