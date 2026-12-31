// Makes what Brazil has of its own on the globe: the face it wears when it rises, and its landscape, the bay of Rio.
//
//   node packages/world/model/globe-brazil.mjs TOOLS EARTH PAINTED
//
// TOOLS and EARTH are those of globe.mjs. PAINTED holds the paintings: bay.png and bay-up.png, hill-l.png and hill-r.png cut
// out of their ground, and pave.png, a paving that goes on over its own edges.
// The result is packages/world/assets/town/globe-brazil/. What stands where is in src/town/globe/lands.ts.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const [, , TOOLS, EARTH, PAINTED] = process.argv;
if (!PAINTED) throw new Error("node packages/world/model/globe-brazil.mjs TOOLS EARTH PAINTED");
const need = createRequire(`${TOOLS}/here.js`);
const { createCanvas, loadImage } = need("@napi-rs/canvas");
const topo = need("topojson-client");
const world = JSON.parse(readFileSync(need.resolve("world-atlas/countries-50m.json"), "utf8"));
const out = new URL("../assets/town/globe-brazil/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });
const save = (name, canvas, quality) =>
  writeFileSync(`${out}${name}.webp`, canvas.toBuffer("image/webp", quality));
const seed = (i) => (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1;
const clamp = (v) => Math.min(1, Math.max(0, v));

// ---- Its face: forest in the north and along the coast, dry grass in the middle, and its large rivers.
/** From which longitude and latitude, and how many degrees: the same numbers are in lands.ts. */
const [WEST, SOUTH, SIDE] = [-75, -35, 42];
const N = 1536;
const k = N / 2048;
const face = createCanvas(N, N);
const c = face.getContext("2d");
const X = (lon) => ((lon - WEST) / SIDE) * N;
const Y = (lat) => ((SOUTH + SIDE - lat) / SIDE) * N;
const wet = (a, b) =>
  clamp((b + 11 + (-50 - a) * 0.35 + Math.sin(a * 0.9) * 1.2 + Math.sin(b * 1.3) * 1.1) / 5);
const FOREST = ["#5d8f4c", "#79a656", "#4c7d48", "#8bb05c"];
const GRASS = ["#d8b765", "#c9a552", "#e3c67a", "#b9a656"];
c.fillStyle = "#d9b45e";
c.fillRect(0, 0, N, N);
c.globalAlpha = 0.5;
for (let i = 0; i < 9000; i++) {
  const [a, b] = [WEST + seed(i) * SIDE, SOUTH + seed(i + 1e4) * SIDE];
  const coast = a > -41 - Math.max(0, -b - 12) * 0.55 && b < -4;
  const green = seed(i + 2e4) < wet(a, b) || (coast && seed(i + 5e4) < 0.6);
  const r = (16 + seed(i + 3e4) * 30) * k;
  c.fillStyle = (green ? FOREST : GRASS)[Math.floor(seed(i + 4e4) * 4)];
  c.beginPath();
  c.ellipse(X(a), Y(b), r * 1.5, r * 0.62, -0.25 + (seed(i + 6e4) - 0.5) * 0.9, 0, 7);
  c.fill();
}
c.globalAlpha = 1;
c.lineCap = c.lineJoin = "round";
// Crowns of trees and short grass, in ink.
for (let i = 0; i < 2600; i++) {
  const [a, b] = [WEST + seed(i + 7e4) * SIDE, SOUTH + seed(i + 8e4) * SIDE];
  const [x, y] = [X(a), Y(b)];
  if (seed(i + 9e4) < wet(a, b)) {
    c.fillStyle = seed(i + 2e4) > 0.5 ? "rgba(58,104,62,.75)" : "rgba(112,158,82,.8)";
    c.beginPath();
    c.arc(x, y, (9 + seed(i) * 6) * k, 0, 7);
    c.fill();
    c.strokeStyle = "rgba(36,54,44,.55)";
    c.lineWidth = 2 * k;
    c.beginPath();
    c.arc(x, y, (10 + seed(i) * 6) * k, 0.2, 2.6);
    c.stroke();
  } else if (i % 3 === 0) {
    c.strokeStyle = "rgba(120,84,44,.45)";
    c.lineWidth = 2.2 * k;
    c.beginPath();
    c.moveTo(x - 9 * k, y);
    c.lineTo(x + 9 * k, y - 2 * k);
    c.stroke();
  }
}
/** How wide a river is painted, by its name in Natural Earth. The Amazon and the Paraná lead. */
const RIVERS = {
  Amazonas: 19,
  Negro: 9,
  Madeira: 9,
  Tapajós: 7,
  Xingu: 7,
  Tocantins: 8,
  Araguaia: 6,
  Purús: 6,
  Japurá: 6,
  Paraná: 9,
  Paranaíba: 5,
  Grande: 5,
  "São  Francisco": 8,
  Uruguay: 5,
};
const rivers = JSON.parse(
  readFileSync(`${EARTH}/ne_50m_rivers_lake_centerlines.geojson`, "utf8"),
).features.filter((f) => RIVERS[f.properties.name] && f.geometry);
// First all the banks, then all the water, so that one runs into the other.
for (const [colour, more] of [
  ["rgba(40,66,84,.75)", 5],
  ["#4fa3c4", 0],
  ["rgba(196,236,240,.55)", null],
])
  for (const { properties, geometry: g } of rivers)
    for (const line of g.type === "LineString" ? [g.coordinates] : g.coordinates) {
      const wide = RIVERS[properties.name];
      c.strokeStyle = colour;
      c.lineWidth = (more === null ? wide * 0.14 : wide + more) * k;
      c.beginPath();
      line.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](X(a), Y(b)));
      c.stroke();
    }
// Darker towards the border.
const brazil = topo
  .feature(world, world.objects.countries)
  .features.find((f) => f.properties.name === "Brazil").geometry;
c.beginPath();
for (const [ring] of brazil.coordinates)
  ring.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](X(a), Y(b)));
c.strokeStyle = "rgba(90,60,40,.35)";
c.lineWidth = 26 * k;
c.stroke();
save("face", face, 70);

// ---- Its landscape
const painted = async (name) => {
  const image = await loadImage(`${PAINTED}/${name}.png`);
  const canvas = createCanvas(image.width, image.height);
  canvas.getContext("2d").drawImage(image, 0, 0);
  return canvas;
};
save("bay", await painted("bay"), 80);
save("bay-up", await painted("bay-up"), 80);
save("pave", await painted("pave"), 72);
{
  // Both hills in one picture.
  const [l, r] = [await painted("hill-l"), await painted("hill-r")];
  const [w, h] = [l.width, l.height].map((v) => Math.round(v * 0.8));
  const both = createCanvas(2 * w, h);
  const x = both.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(l, 0, 0, w, h);
  x.drawImage(r, w, 0, w, h);
  save("hills", both, 76);
}
{
  // The shadow of a palm on the ground: only how dark it is counts.
  const leaf = createCanvas(256, 256);
  const x = leaf.getContext("2d");
  x.scale(0.5, 0.5);
  x.filter = "blur(3px)";
  x.strokeStyle = "#000";
  x.lineWidth = 6.5;
  x.lineCap = "round";
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * 6.283 + 0.3;
    const long = 190 + seed(i) * 40;
    for (let j = 0; j < 26; j++) {
      const f = j / 26;
      const bx = 256 + Math.cos(a) * long * f + Math.cos(a + 1.57) * 34 * f * f;
      const by = 256 + Math.sin(a) * long * f + Math.sin(a + 1.57) * 34 * f * f;
      const l = 58 * Math.sin(Math.min(1, f * 1.15 + 0.12) * 3);
      for (const s of [-1, 1]) {
        x.beginPath();
        x.moveTo(bx, by);
        x.lineTo(bx + Math.cos(a + s * 0.95) * l, by + Math.sin(a + s * 0.95) * l);
        x.stroke();
      }
    }
  }
  save("shadow", leaf, 40);
}
{
  // A low wall, whitewashed, with a coping of stone.
  const wall = createCanvas(1024, 128);
  const x = wall.getContext("2d");
  x.fillStyle = "#efe3cb";
  x.fillRect(0, 0, 1024, 128);
  for (let i = 0; i < 260; i++) {
    x.fillStyle = seed(i) > 0.5 ? "rgba(190,160,120,.10)" : "rgba(255,255,255,.16)";
    x.beginPath();
    x.ellipse(seed(i + 40) * 1024, seed(i + 90) * 128, 20 + seed(i + 7) * 60, 6 + seed(i + 3) * 12, 0, 0, 7);
    x.fill();
  }
  x.fillStyle = "#cdb692";
  x.fillRect(0, 0, 1024, 34);
  x.fillStyle = "rgba(255,246,220,.55)";
  x.fillRect(0, 0, 1024, 9);
  x.strokeStyle = "rgba(62,44,40,.85)";
  x.lineWidth = 3;
  for (const y of [1.5, 34]) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(1024, y);
    x.stroke();
  }
  x.lineWidth = 2.4;
  for (let i = 0; i < 6; i++) {
    x.beginPath();
    x.moveTo(i * 171 + 20, 1);
    x.lineTo(i * 171 + 21, 33);
    x.stroke();
  }
  x.fillStyle = "rgba(80,60,90,.22)";
  x.fillRect(0, 36, 1024, 14);
  x.fillStyle = "rgba(60,46,60,.4)";
  x.fillRect(0, 121, 1024, 7);
  save("wall", wall, 80);
}
