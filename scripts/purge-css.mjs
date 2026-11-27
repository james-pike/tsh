// Removes CSS selectors whose classes/ids are never referenced in src/**/*.{ts,tsx}.
// usage: node scripts/purge-css.mjs <in.css> <out.css> [--report]
// Conservative: a class counts as used if its name appears anywhere in source
// text; dynamic template prefixes (`foo--${x}`) keep every class with that prefix.
import fs from "node:fs";
import path from "node:path";
import postcss from "postcss";
import selectorParser from "postcss-selector-parser";

const [, , inFile, outFile] = process.argv;
const report = process.argv.includes("--report");
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");

const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) =>
  e.isDirectory() ? walk(path.join(d, e.name)) : /\.(tsx?|mjs|js|html)$/.test(e.name) ? [path.join(d, e.name)] : []);
const srcText = walk(path.join(root, "src")).map((f) => fs.readFileSync(f, "utf8")).join("\n");

const used = new Set(srcText.match(/[A-Za-z_][A-Za-z0-9_-]*/g));
// Template-literal prefixes inside class strings: e.g. `product-card__badge--${x}`
const prefixes = [...srcText.matchAll(/([A-Za-z_][A-Za-z0-9_-]*[-_])\$\{/g)].map((m) => m[1]);
// Classes added by Qwik/runtime/libraries that never appear literally in src.
const SAFE = [/^q-/, /^qwik/, /^qui-/, /^is-/, /^ready$/, /^loading$/];
const isUsed = (name) => used.has(name) || prefixes.some((p) => name.startsWith(p)) || SAFE.some((r) => r.test(name));

const css = fs.readFileSync(inFile, "utf8");
const ast = postcss.parse(css);
let removedSel = 0, removedRules = 0;
const dead = new Map();

ast.walkRules((rule) => {
  if (rule.parent?.type === "atrule" && /keyframes/i.test(rule.parent.name)) return;
  const keep = [];
  for (const sel of rule.selectors) {
    let alive = true;
    try {
      // A compound is dead if any plain class/id in it is unused. Pseudo args:
      //  :not(x)              -> never kills (an unmatchable x makes :not true)
      //  :has/:is/:where(a,b) -> kills only if EVERY alternative is dead
      const deadSel = (container) => {
        let d = false;
        container.each((n) => {
          if ((n.type === "class" || n.type === "id") && !isUsed(n.value)) { d = true; if (report) dead.set(n.value, (dead.get(n.value) || 0) + 1); }
          else if (n.type === "pseudo" && n.nodes && n.nodes.length) {
            const name = n.value.toLowerCase();
            if (/^:(has|is|where|matches|-webkit-any|-moz-any)$/.test(name)) { if (n.nodes.every((alt) => deadSel(alt))) d = true; }
          }
        });
        return d;
      };
      selectorParser((root) => { root.each((selNode) => { if (deadSel(selNode)) alive = false; }); }).processSync(sel);
    } catch { /* unparsable: keep */ }
    if (alive) keep.push(sel); else removedSel++;
  }
  if (!keep.length) { rule.remove(); removedRules++; }
  else if (keep.length !== rule.selectors.length) rule.selectors = keep;
});

// Drop empty at-rules (media/supports) repeatedly.
let changed = true;
while (changed) { changed = false; ast.walkAtRules((a) => { if (/^(media|supports|container|layer)$/.test(a.name) && (!a.nodes || a.nodes.every((n) => n.type === "comment"))) { a.remove(); changed = true; } }); }

// Unused keyframes.
const animText = []; ast.walkDecls(/^(animation|animation-name)$/, (d) => animText.push(d.value));
const anims = animText.join(" ");
ast.walkAtRules(/keyframes$/, (a) => { if (!new RegExp(`(^|[\\s,])${a.params.trim()}([\\s,]|$)`).test(anims)) { a.remove(); } });

fs.writeFileSync(outFile, ast.toString());
console.log(`selectors removed: ${removedSel}, rules removed: ${removedRules}`);
console.log(`lines ${css.split("\n").length} -> ${ast.toString().split("\n").length}, bytes ${css.length} -> ${ast.toString().length}`);
if (report) console.log([...dead.entries()].sort((a, b) => b[1] - a[1]).slice(0, 60).map(([k, v]) => `${v}\t${k}`).join("\n"));
