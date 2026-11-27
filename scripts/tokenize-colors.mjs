// Replace colour literals in colour-bearing declarations with per-colour custom
// properties that default to the same value, e.g. `#f2f2f2` -> `var(--c-f2f2f2)`
// with `:root { --c-f2f2f2: #f2f2f2 }`. Light rendering is unchanged; a theme can
// then remap any colour in one place. Prints the colour inventory (count, value).
// usage: node scripts/tokenize-colors.mjs <in.css> <out.css>
import fs from "node:fs";
import postcss from "postcss";

const [inFile, outFile] = process.argv.slice(2);
const ast = postcss.parse(fs.readFileSync(inFile, "utf8"));
const PROPS = /^(color|background|background-color|background-image|border|border-(top|right|bottom|left)(-color)?|border-color|outline|outline-color|box-shadow|fill|stroke|caret-color|text-decoration-color|accent-color|-webkit-text-fill-color|column-rule|text-shadow)$/i;
const named = { white: "#ffffff", black: "#000000" };
const hex6 = (h) => { h = h.toLowerCase(); if (h.length === 4) h = "#" + [...h.slice(1)].map((c) => c + c).join(""); return h; };
const tokens = new Map();
const RE = /#[0-9a-fA-F]{6}\b|#[0-9a-fA-F]{3}\b|\b(?:white|black)\b|rgba?\(\s*\d+\s*,\s*\d+\s*,\s*\d+\s*(?:,\s*[\d.]+\s*)?\)/g;

const roleOf = (prop) => /^(color|fill|stroke|caret-color|-webkit-text-fill-color|text-decoration-color|text-shadow)$/i.test(prop) ? "fg" : /^(border|outline|column-rule)/i.test(prop) ? "bd" : "bg";
ast.walkDecls((d) => {
  if (!PROPS.test(d.prop) || d.prop.startsWith("--")) return;
  const role = roleOf(d.prop);
  if (d.parent?.parent?.type === "atrule" && /keyframes/.test(d.parent.parent.name)) return;
  d.value = d.value.replace(RE, (m) => {
    let key, val;
    if (m.startsWith("#")) { val = hex6(m); key = role + "-" + val.slice(1); }
    else if (named[m.toLowerCase()]) { val = named[m.toLowerCase()]; key = role + "-" + val.slice(1); }
    else {
      const n = m.match(/[\d.]+/g).map(Number);
      const [r, g, b, a = 1] = n;
      if (a === 1) { val = "#" + [r, g, b].map((x) => x.toString(16).padStart(2, "0")).join(""); key = role + "-" + val.slice(1); }
      else { val = `rgba(${r}, ${g}, ${b}, ${a})`; key = `${role}-${[r, g, b].map((x) => x.toString(16).padStart(2, "0")).join("")}-a${String(a).replace(".", "")}`; }
    }
    tokens.set(key, { val, n: (tokens.get(key)?.n || 0) + 1 });
    return `var(--${key})`;
  });
});

const root = postcss.rule({ selector: ":root" });
for (const [k, { val }] of [...tokens.entries()].sort()) root.append(postcss.decl({ prop: "--" + k, value: val }));
ast.prepend(root);
fs.writeFileSync(outFile, ast.toString());
console.log(`${tokens.size} colour tokens`);
console.log([...tokens.entries()].filter(([k]) => !k.includes("-a")).sort((a, b) => b[1].n - a[1].n).map(([k, v]) => `${String(v.n).padStart(4)} ${v.val}`).join("\n"));
