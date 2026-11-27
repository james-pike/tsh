// Single source of truth for the store's category list and their glyphs. Lives
// in its own leaf module (no imports) so BOTH the catalog tab bar
// (product-catalog.tsx) and the shell's menu drawer (routes/layout.tsx) can use
// it without a circular import — the menu's categories then always match the tabs.
// ProductCatalog publishes the list to SecondaryBarContext; the menu reads that.

// Category tabs, in sidebar order.
export const GIFT_CATEGORIES = ["All", "Jackets", "Pants", "Shirts", "Coveralls", "Rainwear", "Hi-Vis", "FR Clothing", "Footwear", "Fleece", "Polos", "Gloves", "Headwear", "Bags"];

// Categories are browsed in groups (sidebar sections, mobile tabs). Picking a
// group shows everything in it; picking a category narrows to that one.
export const CATEGORY_GROUPS: { key: string; cats: string[] }[] = [
  { key: "Workwear", cats: ["Jackets", "Pants", "Shirts", "Coveralls", "Rainwear"] },
  { key: "Hi-Vis & FR", cats: ["Hi-Vis", "FR Clothing"] },
  { key: "Footwear", cats: ["Footwear"] },
  { key: "Casual", cats: ["Fleece", "Polos"] },
  { key: "Safety Supplies", cats: ["Gloves", "Headwear", "Bags"] },
];
/** The categories a selection covers ("All" -> null = everything). */
export const catsFor = (sel: string): string[] | null =>
  sel === "All" ? null : CATEGORY_GROUPS.find((g) => g.key === sel)?.cats ?? [sel];
/** The group a category (or group) belongs to. */
export const groupOf = (sel: string) => CATEGORY_GROUPS.find((g) => g.key === sel || g.cats.includes(sel));
/** URL hash slug for a category or group ("Hi-Vis & FR" -> "hi-vis-fr"). */
export const catSlug = (c: string) => c.toLowerCase().replace(/&/g, "").replace(/\s+/g, "-").replace(/-+/g, "-");

export const CATEGORY_ICONS: Record<string, string> = {
  "Workwear": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3 5 5v16h14V5l-4-2-3 3-3-3zM12 6v15"/></svg>',
  "Hi-Vis & FR": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3 4 6v15h16V6l-5-3M9 3l3 4 3-4M12 7v14"/></svg>',
  "Casual": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3 4 6 2 9.5 5 12v9h14v-9l3-2.5L20 6l-4.5-3"/><path d="M8.5 3a3.5 3.5 0 007 0"/></svg>',
  "Safety Supplies": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 13H5L6 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  "Hi-Vis": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 3 4 6v15h16V6l-5-3M9 3l3 4 3-4M12 7v14"/></svg>',
  "FR Clothing": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3s5 5 5 9a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5-1-7z"/></svg>',
  "Shirts": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 3 3 6l2 2 1-1v14h12V7l1 1 2-2-3-3-3 2a3 3 0 0 1-6 0z"/></svg>',
  "Pants": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 3h10l-1 18h-4l-1-9-1 9H5z"/></svg>',
  "Coveralls": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 3 6 6v15h12V6l-2-3M8 3h8M12 3v18"/></svg>',
  "Rainwear": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M5 11a7 7 0 0 1 14 0M7 16l-1 3M12 16l-1 3M17 16l-1 3"/></svg>',
  "Footwear": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5h4v8l9 3a3 3 0 0 1 2 3v1H4zM4 17h16"/></svg>',
  "Gloves": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7 11V5a1.5 1.5 0 0 1 3 0v6M10 11V4a1.5 1.5 0 0 1 3 0v7M13 11V5a1.5 1.5 0 0 1 3 0v8a6 6 0 0 1-6 6H9a4 4 0 0 1-4-4v-2"/></svg>',
  "Headwear": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 13a9 9 0 0 1 18 0M2 13h20M9 13V8a3 3 0 0 1 6 0v5"/></svg>',
  "Bags": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8h12l1 13H5L6 8z"/><path d="M9 8V6a3 3 0 016 0v2"/></svg>',
  "Fleece": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8.5 3 4 6 2 9.5 5 12v9h14v-9l3-2.5L20 6l-4.5-3"/><path d="M8.5 3a3.5 3.5 0 007 0"/><path d="M12 6.5V21"/></svg>',
  "All": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/></svg>',
  "Jackets": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M15 2l5 6v12a2 2 0 01-2 2h-3V12h-6v10H6a2 2 0 01-2-2V8l5-6"/><path d="M9 2a3 3 0 006 0"/><line x1="12" y1="12" x2="12" y2="22"/></svg>',
  "Polos": '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20.38 3.46L16 2 12 5.5 8 2 3.62 3.46a2 2 0 00-1.34 1.93v15.12a2 2 0 001.34 1.93L8 24l4-3.5L16 24l4.38-1.46a2 2 0 001.34-1.93V5.39a2 2 0 00-1.34-1.93z"/></svg>',
};
