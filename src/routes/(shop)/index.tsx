import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";

// The catalog IS the home route. The ProductCatalog shell is rendered by the
// group layout; this entry just provides the route + document head. The catalog
// grid shows because the layout's <Slot/> (this component) is empty.
export default component$(() => {
  return <></>;
});

export const head: DocumentHead = {
  title: "The Safety House — Workwear & Safety Footwear, Ottawa",
  meta: [
    { name: "description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { name: "theme-color", content: "#ffffff" },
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
