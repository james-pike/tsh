// One-off refactor: the store is always the former "gift" portal. Treat the
// login type as the constant "gift", fold every comparison / branch that
// becomes constant, and delete the dead branches. Edits are applied as text
// spans so untouched code keeps its formatting. Iterates to a fixpoint.
// usage: node scripts/fold-portal.mjs <file.tsx>...
import fs from "node:fs";
import ts from "typescript";

const GIFT_EXPRS = new Set(["loginType.value", "auth.value.loginType", "lt", "loginType"]);
const FALSE_EXPRS = new Set(["isTech.value", "isSafety.value", "isElectrical.value", "isElectrical", "isHvac", "isTech"]);
const TRUE_EXPRS = new Set(["isGift"]);
const CALLS = { hidesPrices: "false", poOptional: "false" };

function lit(node, sf) {
  // Returns {kind:'str'|'bool'|'null', v} when node is a known constant.
  const txt = node.getText(sf);
  if (ts.isParenthesizedExpression(node)) return lit(node.expression, sf);
  if (ts.isStringLiteral(node)) return { kind: "str", v: node.text };
  if (node.kind === ts.SyntaxKind.TrueKeyword) return { kind: "bool", v: true };
  if (node.kind === ts.SyntaxKind.FalseKeyword) return { kind: "bool", v: false };
  if (node.kind === ts.SyntaxKind.NullKeyword) return { kind: "null", v: null };
  if ((ts.isPropertyAccessExpression(node) || ts.isIdentifier(node)) && GIFT_EXPRS.has(txt)) {
    // only when used as a value (not a declaration name / property name)
    const p = node.parent;
    if (ts.isIdentifier(node) && p && ((ts.isVariableDeclaration(p) && p.name === node) || (ts.isPropertyAccessExpression(p) && p.name === node) || ts.isParameter(p) || (ts.isPropertyAssignment(p) && p.name === node) || ts.isShorthandPropertyAssignment(p) || ts.isBindingElement(p))) return null;
    return { kind: "str", v: "gift" };
  }
  if ((ts.isPropertyAccessExpression(node) || ts.isIdentifier(node)) && FALSE_EXPRS.has(txt)) {
    const p = node.parent;
    if (ts.isIdentifier(node) && p && ((ts.isVariableDeclaration(p) && p.name === node) || (ts.isPropertyAccessExpression(p) && p.name === node))) return null;
    return { kind: "bool", v: false };
  }
  if (ts.isIdentifier(node) && TRUE_EXPRS.has(txt)) {
    const p = node.parent;
    if (p && ((ts.isVariableDeclaration(p) && p.name === node) || (ts.isPropertyAccessExpression(p) && p.name === node))) return null;
    return { kind: "bool", v: true };
  }
  if (ts.isCallExpression(node) && ts.isIdentifier(node.expression) && CALLS[node.expression.text] !== undefined) return { kind: "bool", v: CALLS[node.expression.text] === "true" };
  if (ts.isPrefixUnaryExpression(node) && node.operator === ts.SyntaxKind.ExclamationToken) {
    const l = lit(node.operand, sf); if (l && l.kind === "bool") return { kind: "bool", v: !l.v };
  }
  if (ts.isBinaryExpression(node)) {
    const op = node.operatorToken.kind;
    const a = lit(node.left, sf), b = lit(node.right, sf);
    if ((op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken || op === ts.SyntaxKind.ExclamationEqualsToken) && a && b && a.kind === "str" && b.kind === "str") {
      const eq = a.v === b.v; return { kind: "bool", v: (op === ts.SyntaxKind.EqualsEqualsEqualsToken || op === ts.SyntaxKind.EqualsEqualsToken) ? eq : !eq };
    }
    if (op === ts.SyntaxKind.AmpersandAmpersandToken && a && a.kind === "bool" && b && b.kind === "bool") return { kind: "bool", v: a.v && b.v };
    if (op === ts.SyntaxKind.BarBarToken && a && a.kind === "bool" && b && b.kind === "bool") return { kind: "bool", v: a.v || b.v };
    if (op === ts.SyntaxKind.AmpersandAmpersandToken && a && a.kind === "bool" && !a.v) return { kind: "bool", v: false };
    if (op === ts.SyntaxKind.BarBarToken && a && a.kind === "bool" && a.v) return { kind: "bool", v: true };
  }
  return null;
}

function pass(code, file) {
  const sf = ts.createSourceFile(file, code, ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
  const edits = [];
  const claimed = [];
  const overlaps = (s, e) => claimed.some(([a, b]) => s < b && e > a);
  const edit = (s, e, t) => { if (overlaps(s, e)) return; claimed.push([s, e]); edits.push([s, e, t]); };
  const txt = (n) => code.slice(n.getStart(sf), n.getEnd());

  const visit = (node) => {
    // JSX: {cond && <X/>} / {cond ? A : B} / {false}
    if (ts.isJsxExpression(node) && node.expression) {
      const e = node.expression;
      const s = node.getStart(sf), end = node.getEnd();
      if (ts.isBinaryExpression(e) && e.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken) {
        const l = lit(e.left, sf);
        if (l && l.kind === "bool") { edit(s, end, l.v ? `{${txt(e.right)}}` : ""); return; }
      }
      if (ts.isConditionalExpression(e)) {
        const l = lit(e.condition, sf);
        if (l && l.kind === "bool") { edit(s, end, `{${txt(l.v ? e.whenTrue : e.whenFalse)}}`); return; }
      }
      const l = lit(e, sf);
      if (l && l.kind === "bool" && !ts.isJsxAttribute(node.parent)) { edit(s, end, ""); return; }
    }
    if (ts.isConditionalExpression(node)) {
      const l = lit(node.condition, sf);
      if (l && l.kind === "bool") { const k = l.v ? node.whenTrue : node.whenFalse; edit(node.getStart(sf), node.getEnd(), ts.isParenthesizedExpression(k) || ts.isIdentifier(k) || ts.isStringLiteral(k) || ts.isCallExpression(k) || ts.isPropertyAccessExpression(k) ? txt(k) : `(${txt(k)})`); return; }
    }
    if (ts.isIfStatement(node)) {
      const l = lit(node.expression, sf);
      if (l && l.kind === "bool") {
        const body = l.v ? node.thenStatement : node.elseStatement;
        let rep = "";
        if (body) rep = ts.isBlock(body) ? code.slice(body.getStart(sf) + 1, body.getEnd() - 1).trim() : txt(body);
        if (rep && ts.isBlock(body) && /\b(const|let)\b/.test(rep)) rep = `{ ${rep} }`;
        edit(node.getStart(sf), node.getEnd(), rep); return;
      }
    }
    if (ts.isBinaryExpression(node) && (node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken || node.operatorToken.kind === ts.SyntaxKind.BarBarToken)) {
      const a = lit(node.left, sf);
      if (a && a.kind === "bool") {
        const and = node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
        if (and && a.v) { edit(node.getStart(sf), node.getEnd(), `(${txt(node.right)})`); return; }
        if (!and && !a.v) { edit(node.getStart(sf), node.getEnd(), `(${txt(node.right)})`); return; }
      }
      const b = lit(node.right, sf);
      if (b && b.kind === "bool" && !ts.isJsxExpression(node.parent)) {
        const and = node.operatorToken.kind === ts.SyntaxKind.AmpersandAmpersandToken;
        // x && true -> x ; x || false -> x   (only when x is pure-ish: keep side effects)
        if ((and && b.v) || (!and && !b.v)) { edit(node.getStart(sf), node.getEnd(), `(${txt(node.left)})`); return; }
      }
    }
    if ((ts.isBinaryExpression(node) || ts.isPrefixUnaryExpression(node)) && !ts.isJsxExpression(node.parent)) {
      const l = lit(node, sf);
      if (l && l.kind === "bool") { edit(node.getStart(sf), node.getEnd(), String(l.v)); return; }
    }
    if (ts.isParenthesizedExpression(node)) {
      const l = lit(node.expression, sf);
      if (l && l.kind === "bool" && (node.expression.kind === ts.SyntaxKind.TrueKeyword || node.expression.kind === ts.SyntaxKind.FalseKeyword)) { edit(node.getStart(sf), node.getEnd(), String(l.v)); return; }
    }
    ts.forEachChild(node, visit);
  };
  visit(sf);
  if (!edits.length) return null;
  edits.sort((a, b) => b[0] - a[0]);
  let out = code;
  for (const [s, e, t] of edits) out = out.slice(0, s) + t + out.slice(e);
  return { out, n: edits.length };
}

for (const file of process.argv.slice(2)) {
  let code = fs.readFileSync(file, "utf8"); const before = code.split("\n").length; let total = 0;
  for (let i = 0; i < 40; i++) { const r = pass(code, file); if (!r) break; code = r.out; total += r.n; }
  fs.writeFileSync(file, code);
  console.log(`${file}: ${total} edits, lines ${before} -> ${code.split("\n").length}`);
}
