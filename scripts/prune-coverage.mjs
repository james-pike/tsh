// Remove style rules that Chrome never matched in any coverage run.
// usage: node scripts/prune-coverage.mjs <in.css> <coverage.json> <out.css>
// Keeps: rules inside @keyframes/@font-face/@property, and rules whose selectors
// use interaction / transient pseudo-classes (hover, focus, active, …) — those
// can't be exercised reliably headless; the static purge already vetted them.
import fs from "node:fs";
import postcss from "postcss";
const [inFile, covFile, outFile] = process.argv.slice(2);
const css = fs.readFileSync(inFile, "utf8");
const { used } = JSON.parse(fs.readFileSync(covFile, "utf8"));
const usedStarts = new Set(used.map(([s]) => s));
const ast = postcss.parse(css);
const INTERACTIVE = /:(hover|focus|focus-visible|focus-within|active|disabled|checked|invalid|visited|placeholder-shown|autofill|-webkit-autofill)|::(placeholder|selection|-webkit-|-moz-)|:-webkit-|:-moz-/;
let removed = 0, kept = 0, keptInteractive = 0;
ast.walkRules((rule) => {
  const p = rule.parent;
  if (p && p.type === "atrule" && /keyframes|font-face|property|page/.test(p.name)) return;
  const off = rule.source?.start?.offset;
  if (off === undefined) return;
  if (usedStarts.has(off)) { kept++; return; }
  if (INTERACTIVE.test(rule.selector)) { keptInteractive++; return; }
  rule.remove(); removed++;
});
let changed = true;
while (changed) { changed = false; ast.walkAtRules((a) => { if (/^(media|supports|container|layer)$/.test(a.name) && (!a.nodes || a.nodes.every((n) => n.type === "comment"))) { a.remove(); changed = true; } }); }
const animText = []; ast.walkDecls(/^(animation|animation-name)$/, (d) => animText.push(d.value));
const anims = animText.join(" ");
ast.walkAtRules(/keyframes$/, (a) => { if (!new RegExp(`(^|[\\s,])${a.params.trim()}([\\s,]|$)`).test(anims)) a.remove(); });
const out = ast.toString();
fs.writeFileSync(outFile, out);
console.log(`rules kept(used) ${kept}, kept(interactive) ${keptInteractive}, removed ${removed}`);
console.log(`lines ${css.split("\n").length} -> ${out.split("\n").length}, bytes ${css.length} -> ${out.length}`);
