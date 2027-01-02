// Finds every text in Hebrew in the code, and puts it into the language that was chosen. The texts stay where they are used:
// nobody moves them into files, and nobody writes anything around them. The build does it (apps/web/texts.ts), and the tool
// that gathers them for translation reads them in the same way, so nothing can be missed by one and seen by the other.
import { parseSync } from "rolldown/utils";

export const HEBREW = /[\u0590-\u05ff]/;
/** What an element of a page says, as React reads it: lines are joined by one space, and their edges go. */
export function told(raw) {
  const lines = raw.split(/\r?\n/);
  return lines
    .map((l, i) => {
      let s = l.replaceAll("\t", " ");
      if (i) s = s.replace(/^ +/, "");
      if (i < lines.length - 1) s = s.replace(/ +$/, "");
      return s;
    })
    .filter(Boolean)
    .join(" ");
}
/** A literal that is a type, or belongs to the code and not to anyone who reads. */
const SKIPS = new Set([
  "TSLiteralType",
  "ImportDeclaration",
  "ExportNamedDeclaration",
  "ExportAllDeclaration",
]);

/**
 * What there is in a file of code: `texts` in Hebrew, `opens` (other files that are opened later) and `files` (pictures and
 * sounds). Each with where it is, from and to.
 */
export function read(code, path) {
  const found = { texts: [], opens: [], files: [] };
  const { program, errors } = parseSync(path, code, { lang: path.endsWith("x") ? "tsx" : "ts" });
  if (errors.length) throw new Error(`${path}: ${errors[0].message}`);
  const text = (n, kind, more) => found.texts.push({ from: n.start, to: n.end, kind, ...more });
  const walk = (n, parent, key) => {
    if (Array.isArray(n)) {
      for (const one of n) walk(one, parent, key);
      return;
    }
    if (!n || typeof n !== "object" || !n.type) return;
    if (SKIPS.has(n.type) && !n.declaration) return;
    if (n.type === "Literal" && typeof n.value === "string" && HEBREW.test(n.value)) {
      const named = key === "key" && !parent.computed;
      text(n, named ? "name" : parent.type === "JSXAttribute" ? "attribute" : "text", { said: n.value });
    } else if (n.type === "Literal" && n.value === "rtl" && parent.type !== "JSXAttribute")
      // In the code of the world it says "as one reads here".
      text(n, "way", { said: "rtl" });
    else if (n.type === "JSXText" && HEBREW.test(n.value)) {
      const said = told(n.value);
      text(n, "page", { said: said.trim(), before: /^ /.test(said), after: / $/.test(said) });
    } else if (n.type === "TemplateLiteral" && n.quasis.some((q) => HEBREW.test(q.value.cooked ?? ""))) {
      if (parent.type !== "TaggedTemplateExpression")
        text(n, "words", {
          said: n.quasis.map((q, i) => (i ? `{${i - 1}}` : "") + q.value.cooked).join(""),
          values: n.expressions.map((e) => code.slice(e.start, e.end)),
        });
    } else if (
      n.type === "TemplateElement" &&
      !parent.quasis?.some((q) => HEBREW.test(q.value.cooked ?? ""))
    ) {
      // Between two numbers it divides, and not everybody writes that in the same way. Among words the translation says it.
      const from = n.start + code.slice(n.start).indexOf(n.value.raw);
      for (const m of n.value.raw.matchAll(/(?<=^|\d) : (?=$|\d)/g))
        found.texts.push({ from: from + m.index, to: from + m.index + 3, kind: "divide", said: ":" });
    } else if (n.type === "ImportExpression" && n.source.type === "Literal")
      found.opens.push({ from: n.start, to: n.end, what: n.source.value });
    else if (
      n.type === "NewExpression" &&
      n.callee.name === "URL" &&
      n.arguments[0]?.type === "Literal" &&
      n.arguments[1]?.type === "MemberExpression"
    )
      found.files.push({ from: n.start, to: n.end, file: n.arguments[0].value });
    for (const k in n) if (k !== "type" && k !== "start" && k !== "end" && k !== "parent") walk(n[k], n, k);
  };
  walk(program, { type: "" }, "");
  return found;
}

/** The texts of a file of content, each with the way to it, such as `items[2].hint`. */
export function readContent(json) {
  const texts = [];
  const walk = (v, at) => {
    if (typeof v === "string") {
      if (HEBREW.test(v)) texts.push({ said: v, at, kind: "text" });
    } else if (Array.isArray(v)) {
      for (const [i, one] of v.entries()) walk(one, `${at}[${i}]`);
    } else if (v && typeof v === "object")
      for (const [k, one] of Object.entries(v)) {
        if (HEBREW.test(k)) texts.push({ said: k, at, kind: "name" });
        walk(one, at ? `${at}.${k}` : k);
      }
  };
  walk(JSON.parse(json), "");
  return texts;
}
