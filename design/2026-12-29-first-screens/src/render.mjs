// node src/render.mjs [screen,screen]   Draws every screen in both themes, for a phone and a computer, into stills/.
// The 3D pictures come ready from city/pictures/: Blender drew them in color, and in lines for the sketch.
import { copyFileSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { loadImage } from "@napi-rs/canvas";
import { screens } from "./screens.mjs";
import { UI } from "./ui.mjs";

const out = new URL("../stills/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const only = process.argv[2]?.split(",");
const PHONE = { w: 780, h: 360, dpr: 2 };
const TALL = { w: 360, h: 780, dpr: 2 };
const WIDE = { w: 1280, h: 800, dpr: 1.5 };
const upright = ["login", "mine"];

const problems = [];
function check(name, u) {
  for (const t of u.texts) {
    if (t.x < -0.5 || t.x + t.w > u.w + 0.5 || t.y < 0 || t.y + t.h > u.h + 2)
      problems.push(`${name}: "${t.str}" is cut off`);
    if (t.size < 16) problems.push(`${name}: "${t.str}" is ${t.size}px`);
    if (t.max && t.w > t.max + 1) problems.push(`${name}: "${t.str}" is wider than its place`);
  }
  const meet = (a, b, room) =>
    a.x < b.x + b.w + room && b.x < a.x + a.w + room && a.y < b.y + b.h + room && b.y < a.y + a.h + room;
  for (const [i, a] of u.tags.entries())
    for (const b of [...u.tags.slice(i + 1), ...u.touches])
      if (meet(a, b, 2)) problems.push(`${name}: the name "${a.label}" meets "${b.label}"`);
  for (const [i, a] of u.touches.entries()) {
    if (a.w < 48 || a.h < 48) problems.push(`${name}: "${a.label}" is ${Math.round(a.w)}x${Math.round(a.h)}`);
    if (a.x < 0 || a.y < 0 || a.x + a.w > u.w || a.y + a.h > u.h)
      problems.push(`${name}: "${a.label}" leaves the screen`);
    for (const b of u.touches.slice(i + 1)) {
      const gx = Math.max(a.x, b.x) - Math.min(a.x + a.w, b.x + b.w);
      const gy = Math.max(a.y, b.y) - Math.min(a.y + a.h, b.y + b.h);
      if (Math.max(gx, gy) < 7.5)
        problems.push(`${name}: "${a.label}" and "${b.label}" are ${Math.round(Math.max(gx, gy))}px apart`);
    }
  }
}

const names = ["cup", "coin", "card", "quarter", "triangle", "boat", "tower", "compass"];
const city = new URL("../city/pictures/", import.meta.url).pathname;
const places = JSON.parse(readFileSync(`${city}places.json`, "utf8"));
const things = { false: { logo: await loadImage(`${city}logo.webp`) }, true: {} };
for (const n of names)
  for (const sketch of [false, true])
    things[sketch][n] = await loadImage(`${city}thing-${n}${sketch ? "-ink" : ""}.webp`);
for (const [i, name] of Object.keys(screens).entries()) {
  if (only && !only.includes(name)) continue;
  const up = upright.includes(name);
  const sizes = [
    ["phone", up ? TALL : PHONE, up ? "tall" : "phone"],
    ["computer", WIDE, "wide"],
  ];
  if (name === "world") sizes.push(["phone-upright", TALL, "tall"]);
  for (const [device, size, shape] of sizes)
    for (const sketch of [false, true]) {
      const here = places[`${name}-${shape}`] ?? {};
      const image = await loadImage(`${city}${name}-${shape}${sketch ? "-ink" : ""}.webp`);
      const u = new UI(image, size.w, size.h, size.dpr, sketch);
      screens[name](u, (k) => [here[k][0] * size.w, here[k][1] * size.h], things[sketch]);
      const file = `${i + 1}-${name}-${sketch ? "sketch" : "city"}-${device}`;
      check(file, u);
      writeFileSync(`${out}${file}.webp`, u.c.toBuffer("image/webp", 88));
    }
}
// The neighbourhoods, without anything over them
const views = { square: "world-wide", map: "n_map-wide" };
for (const n of ["geometry", "fractions", "times", "division", "dna", "words", "earth"])
  views[n] = `n_${n}-wide`;
if (!only)
  for (const [n, file] of Object.entries(views)) {
    copyFileSync(`${city}${file}.webp`, `${out}place-${n}-city.webp`);
    copyFileSync(`${city}${file}-ink.webp`, `${out}place-${n}-sketch.webp`);
  }
for (const p of problems) console.log("!", p);
console.log(problems.length ? `${problems.length} to fix` : "Every text and button fits.");
