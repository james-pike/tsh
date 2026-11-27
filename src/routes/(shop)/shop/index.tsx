import { component$ } from "@builder.io/qwik";
import type { DocumentHead } from "@builder.io/qwik-city";

// The shop: the same catalog as the home page, without the carousel cover, so
// shoppers coming back from a product (or picking a category) land straight on
// the products. The catalog itself is rendered by the (shop) group layout.
export default component$(() => <></>);

export const head: DocumentHead = {
  title: "Shop — The Safety House",
  meta: [
    { name: "description", content: "Shop workwear, CSA safety footwear, hi-vis & FR and safety supplies from The Safety House in Ottawa." },
  ],
};
