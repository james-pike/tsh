import { FeatureCells } from "../../components/feature-cells/feature-cells";
import { component$, Slot } from "@builder.io/qwik";
import { useLocation } from "@builder.io/qwik-city";
import { ProductCatalog } from "../../components/product-catalog/product-catalog";
import { Hero } from "../../components/hero/hero";

// ONE shared shell for the whole shop: the catalog at "/" and each product at
// "/<sku>/". The sidebar + header live inside ProductCatalog and stay mounted as
// a single instance across the catalog ↔ product navigation, so there is no
// layout shift and no styling divergence between the two views. On a product
// route the routed <Slot/> (the product detail) renders in ProductCatalog's main
// column instead of the grid. The store-front hero sits above the catalog on
// the home page only.
export default component$(() => {
  const loc = useLocation();
  return (
    <div class="apparel-page dot-pattern">
      {loc.url.pathname === "/" && <Hero />}
      {loc.url.pathname === "/" && <FeatureCells />}
      <ProductCatalog>
        <Slot />
      </ProductCatalog>
    </div>
  );
});
