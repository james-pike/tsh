// Strip comments, drop declarations overridden later in the same rule, remove
// empty rules/at-rules. usage: node scripts/tidy-css.mjs <in.css> <out.css>
import fs from "node:fs";
import postcss from "postcss";
const [inFile, outFile] = process.argv.slice(2);
const css = fs.readFileSync(inFile, "utf8");
const ast = postcss.parse(css);
let dropped = 0;
ast.walkComments((c) => c.remove());
ast.walkRules((rule) => {
  // Last declaration of a property wins unless an earlier one is !important and the later isn't.
  // Keep fallbacks: same prop with a vendor-prefixed / different-syntax value (e.g. -webkit-fill-available, var()).
  const decls = rule.nodes.filter((n) => n.type === "decl");
  const seen = new Map();
  for (let i = decls.length - 1; i >= 0; i--) {
    const d = decls[i];
    const key = d.prop.toLowerCase();
    const later = seen.get(key);
    if (!later) { seen.set(key, d); continue; }
    const fallbackish = /^-|var\(|env\(|dvh|svh|lvh|cqi|cqw|cqh|fill-available|fit-content|min\(|max\(|clamp\(/i.test(later.value) || /^-/.test(d.value);
    if (d.important && !later.important) continue;
    if (fallbackish && d.value !== later.value) continue;
    d.remove(); dropped++;
  }
});
let changed = true;
while (changed) {
  changed = false;
  ast.walkRules((r) => { if (!r.nodes.length) { r.remove(); changed = true; } });
  ast.walkAtRules((a) => { if (/^(media|supports|container|layer)$/.test(a.name) && (!a.nodes || !a.nodes.length)) { a.remove(); changed = true; } });
}
ast.raws.after = "\n";
const out = ast.toString().replace(/\n\s*\n+/g, "\n");
fs.writeFileSync(outFile, out);
console.log(`dropped ${dropped} overridden declarations; lines ${css.split("\n").length} -> ${out.split("\n").length}; bytes ${css.length} -> ${out.length}`);
