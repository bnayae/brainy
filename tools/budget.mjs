// Stops a build that is heavier than budgets.json allows (docs/speed.md). Runs in `npm run check`, after the build.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, sep } from "node:path";
import { pathToFileURL } from "node:url";
import { gzipSync } from "node:zlib";

/** What was heavier than this before there were budgets: it may stay as it is, and not grow. */
const BEFORE = { "the drawn street": 5400 };

const kb = (bytes) => Math.round(bytes / 100) / 10;
const walk = (dir) =>
  readdirSync(dir, { recursive: true, withFileTypes: true })
    .filter((f) => f.isFile())
    .map((f) => join(f.parentPath, f.name));

const later = JSON.parse(readFileSync(new URL("../apps/web/later.json", import.meta.url), "utf8"));
/** The shelf of words, or the newspaper, that a file is of: each comes by itself, so nobody brings all of `words` at once. */
const shelfOf = (folder, file) => {
  if (folder !== "words") return false;
  const of = file.split(".")[0].replace(/^voice-[a-z]+-/, "");
  return Object.keys(later).find((p) => p === `shelf_${of}` || (p === "news" && /^news(-|$)/.test(of)));
};

/** The parts that the files of packages/world/assets belong to: [kind, name, kilobytes]. */
export function partsOf(files) {
  const parts = [];
  const areas = new Map();
  for (const { path, bytes } of files) {
    const [folder, ...rest] = path.split("/");
    const name = rest.join("/");
    if (/\.(webp|avif)$/.test(path)) parts.push(["picture", path, kb(bytes)]);
    if (!rest.length) {
      // Straight in the folder: the street as it is drawn in ink. The gate belongs to every look.
      if (/^(sketch|street)/.test(folder))
        areas.set("the drawn street", (areas.get("the drawn street") ?? 0) + bytes);
    } else if (folder === "characters") parts.push(["character", name, kb(bytes)]);
    else if (folder === "helpers") parts.push(["helper", name, kb(bytes)]);
    else if (folder === "faces") parts.push(["face", name, kb(bytes)]);
    else if (folder === "music" || folder === "explain") {
      if (!name.endsWith(".json")) parts.push(["clip", name, kb(bytes)]);
    } else {
      // Everything else is an area. Nobody loads two looks of it at once.
      const file = rest.at(-1);
      const area = shelfOf(folder, file) || [folder, ...rest.slice(0, -1)].join("/");
      const looks = file.startsWith("sketch")
        ? ["sketch"]
        : /^(city|glow)/.test(file)
          ? ["city"]
          : ["city", "sketch"];
      for (const look of looks) areas.set(`${area}, ${look}`, (areas.get(`${area}, ${look}`) ?? 0) + bytes);
    }
  }
  for (const [name, bytes] of areas) parts.push(["area", name, kb(bytes)]);
  return parts;
}
/** What a part of the app that has a number of its own weighs, and what everything else does, in kilobytes. */
export function weighs(files, parts, own) {
  const of = Object.fromEntries(Object.keys(own).map((part) => [part, 0]));
  let all = 0;
  for (const { path, bytes } of files) {
    const part = Object.keys(own).find((p) => parts[p]?.includes(path));
    if (part) of[part] += bytes;
    else all += bytes;
  }
  return { all: kb(all), parts: Object.entries(of).map(([part, bytes]) => ["part", part, kb(bytes)]) };
}
const mostOf = (kind, name, most) => Math.max(most[kind], BEFORE[name] ?? 0);
export function tooHeavy(parts, most) {
  return parts
    .filter(([kind, name, size]) => size > mostOf(kind, name, most))
    .map(
      ([kind, name, size]) => `${kind} ${name}: ${size} KB, and ${mostOf(kind, name, most)} KB is the most`,
    );
}
/** How the heaviest part of a kind stands, next to the limit that it really has. */
export function stands(parts, kind, most) {
  const [top] = parts.filter(([k]) => k === kind).sort((a, b) => b[2] - a[2]);
  return top && `${kind}: ${top[2]} of ${mostOf(kind, top[1], most)} KB (${top[1]})`;
}

/** What the page itself brings before anything else: its code, and what that can't begin without. */
export const firstOf = (page) =>
  [...page.matchAll(/(?:src|rel="modulepreload"[^>]*href)="\.\/(assets\/[^"]+\.js)"/g)].map(
    ([, name]) => name,
  );

function main() {
  const budget = JSON.parse(readFileSync("budgets.json", "utf8"));
  const from = "packages/world/assets";
  const parts = partsOf(
    walk(from).map((f) => ({
      path: f
        .slice(from.length + 1)
        .split(sep)
        .join("/"),
      bytes: statSync(f).size,
    })),
  );
  const problems = tooHeavy(parts, budget.files);

  const dist = "apps/web/dist";
  const page = readFileSync(join(dist, "index.html"), "utf8");
  const first = firstOf(page);
  const files = walk(dist)
    .filter((f) => f.endsWith(".js"))
    .map((f) => ({
      name: f
        .slice(dist.length + 1)
        .split(sep)
        .join("/"),
      text: readFileSync(f),
    }))
    .map(({ name, text }) => {
      // three.js signs the page that it runs in.
      const kind = first.includes(name) ? "first" : text.includes("__THREE__") ? "engine" : "other";
      return [kind, name, kb(gzipSync(text).length)];
    });
  // Counted as one, or it could be cut in two to weigh less.
  const opening = files.filter(([kind]) => kind === "first").reduce((sum, [, , size]) => sum + size, 0);
  const code = [
    ["first", first.join(" + "), Math.round(opening * 10) / 10],
    ...files.filter(([k]) => k !== "first"),
  ];
  for (const kind of ["first", "engine"])
    if (!code.some(([k, , size]) => k === kind && size))
      problems.push(`The ${kind} code wasn't found in ${dist}`);
  problems.push(...tooHeavy(code, budget.code));
  const whole = walk(dist).map((f) => ({
    path: f
      .slice(dist.length + 1)
      .split(sep)
      .join("/"),
    bytes: statSync(f).size,
  }));
  const own = weighs(whole, JSON.parse(readFileSync(join(dist, "later.json"), "utf8")), budget.parts);
  const { all } = own;
  for (const [, part, size] of own.parts) {
    if (!size) problems.push(`No file of the part ${part} was found in ${dist}`);
    if (size > budget.parts[part])
      problems.push(`The part ${part}: ${size} KB, and ${budget.parts[part]} KB is the most`);
    console.log(`part ${part}: ${size} of ${budget.parts[part]} KB`);
  }
  // A street whose shelves come one by one is still one place, and an owner said how much a place may bring.
  for (const [street, most] of Object.entries(budget.streets)) {
    const all = own.parts
      .filter(([, p]) => p === street || p === "news" || p.startsWith("shelf_"))
      .reduce((a, [, , kb]) => a + kb, 0);
    if (all > most)
      problems.push(`The street ${street} with its shelves: ${all} KB, and ${most} KB is the most`);
    console.log(`street ${street} with its shelves: ${Math.round(all)} of ${most} KB`);
  }
  if (all > budget.all)
    problems.push(`Everything else together: ${all} KB, and ${budget.all} KB is the most`);

  for (const [list, most] of [
    [parts, budget.files],
    [code, budget.code],
  ])
    for (const kind of Object.keys(most)) {
      const line = stands(list, kind, most);
      if (line) console.log(line);
    }
  console.log(`everything else together: ${all} of ${budget.all} KB`);
  for (const p of problems) console.error(process.env.CI ? `::error::${p}` : `✗ ${p}`);
  if (problems.length) {
    console.error("Load it only when it is needed, or make it lighter: docs/speed.md.");
    process.exit(1);
  }
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? "").href) main();
