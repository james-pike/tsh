import { component$ } from "@builder.io/qwik";
import { useLocation, routeLoader$ } from "@builder.io/qwik-city";
import type { DocumentHead } from "@builder.io/qwik-city";
import { allProducts } from "../../apparel/products";
import { ProductDetailPanel } from "../../../components/product-detail/product-detail";
import { inStore } from "../../../lib/lineup";

// Guards the /<sku>/ route. Unknown slugs (including the retired "/apparel"
// path) redirect to the catalog, and a SKU that isn't in the store's lineup is a
// 404. Enforced server-side so it can't be bypassed by editing the URL.
export const useProductGuard = routeLoader$((ev) => {
  const product = allProducts.find((p) => p.sku === ev.params.sku);
  if (!product) throw ev.redirect(302, "/");
  const allowed = inStore(product as { portals?: string[] });
  if (!allowed) ev.status(404);
  return { allowed };
});

// The /<sku>/ route: a thin wrapper around <ProductDetailPanel>. It renders into
// the shared shell's main column (the group layout keeps ProductCatalog — and so
// the sidebar/header — mounted), so navigating catalog ↔ product never shifts.
export default component$(() => {
  const loc = useLocation();
  const guard = useProductGuard();
  if (!guard.value.allowed) {
    return (
      <div style="max-width:640px;margin:0 auto;padding:80px 24px;text-align:center;">
        <h1 style="font-size:24px;font-weight:700;margin:0 0 8px;color:#1d2229;">Product not found</h1>
        <p style="color:#4a525d;margin:0 0 20px;">This item isn’t in the store right now.</p>
        <a href="/" style="display:inline-block;padding:11px 20px;background:#263447;color:#fff;border-radius:3px;text-decoration:none;font-weight:700;">Back to the store</a>
      </div>
    );
  }
  return <ProductDetailPanel sku={loc.params.sku} />;
});

export const head: DocumentHead = ({ params, resolveValue }) => {
  const guard = resolveValue(useProductGuard);
  const product = allProducts.find((p) => p.sku === params.sku);
  // Short "<product> - The Safety House" tab titles.
  const suffix = "The Safety House";
  if (!guard.allowed || !product) return { title: `Product - ${suffix}` };
  const description = [product.material, product.details].filter(Boolean).join(". ").slice(0, 160);
  // schema.org Product: lets search engines show the name, brand and price.
  const brand = product.name.split(" ").slice(0, product.name.startsWith("The North Face") ? 3 : 1).join(" ");
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Product",
    name: product.name,
    sku: product.sku,
    brand: { "@type": "Brand", name: brand },
    description,
    image: product.img.split("?")[0],
    offers: { "@type": "Offer", priceCurrency: "CAD", price: product.price.toFixed(2) },
  };
  return {
    title: `${product.name} - ${suffix}`,
    meta: [{ name: "description", content: description }],
    scripts: [{ props: { type: "application/ld+json" }, script: JSON.stringify(jsonLd) }],
  };
};
