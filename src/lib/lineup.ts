// Which products the store shows. Shared by the catalog, the product route
// guard and the menu drawer so all three always agree. Membership is driven by
// the product data: a product is in the store when its portals include "gift"
// (the tag the catalog was built from).
export const inStore = (p: { portals?: string[] }): boolean => !!p.portals?.includes("gift");
