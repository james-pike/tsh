import { component$, Slot } from "@builder.io/qwik";
import { ProductCatalog } from "../../components/product-catalog/product-catalog";

// ONE shared shell for the whole shop: the catalog at "/" and each product at
// "/<sku>/". The sidebar + header live inside ProductCatalog and stay mounted as
// a single instance across the catalog ↔ product navigation, so there is no
// layout shift and no styling divergence between the two views. On a product
// route the routed <Slot/> (the product detail) renders in ProductCatalog's main
// column instead of the grid.
export default component$(() => {
  return (
    <div class="apparel-page dot-pattern">
      <ProductCatalog>
        <Slot />
      </ProductCatalog>
    </div>
  );
});
