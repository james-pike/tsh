import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";
import { useAuthCheck } from "../layout";

// The catalog IS the home route. The ProductCatalog shell is rendered by the
// group layout; this entry just provides the route + document head. The catalog
// grid shows because the layout's <Slot/> (this component) is empty.
export default component$(() => {
  return <></>;
});

// Gift portal: a short tab title that starts with the portal name.
export const head: DocumentHead = ({ resolveValue }) => ({
  title: resolveValue(useAuthCheck).loginType === "gift" ? "The Safety House — Workwear & Safety Footwear, Ottawa" : "The Safety House",
  meta: [
    { name: "description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { name: "robots", content: "noindex, nofollow" },
    { name: "theme-color", content: "#ffffff" },
    { property: "og:title", content: "The Safety House" },
    { property: "og:description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { property: "og:type", content: "website" },
    { property: "og:url", content: "https://www.mnbsapparel.ca/" },
    { property: "og:image", content: "https://www.mnbsapparel.ca/modernniagara-logo.png" },
    { name: "twitter:card", content: "summary" },
    { name: "twitter:title", content: "The Safety House" },
    { name: "twitter:description", content: "Workwear, CSA safety footwear and in-house embroidery from The Safety House in Ottawa." },
    { name: "twitter:image", content: "https://www.mnbsapparel.ca/modernniagara-logo.png" },
  ],
});
