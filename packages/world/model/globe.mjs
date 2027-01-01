// Makes the globe of the street of countries: the map it wears, and the shape of every country.
//
//   node packages/world/model/globe.mjs TOOLS EARTH
//
// TOOLS is a folder with node_modules that hold @napi-rs/canvas, topojson-client and world-atlas (all of them free to use).
// EARTH holds three files of Natural Earth 5.1.2, which is in the public domain, from its geojson folder:
// ne_50m_lakes, ne_50m_rivers_lake_centerlines and ne_50m_admin_0_boundary_lines_disputed_areas.
// The result is packages/world/assets/town/globe/map.webp and lands.bin, in the format of src/street/load.ts.
// What a country has of its own, such as its landscape, is made by a script of its own: globe-brazil.mjs.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";
import { gzipSync } from "node:zlib";

const [, , TOOLS, EARTH] = process.argv;
if (!EARTH) throw new Error("node packages/world/model/globe.mjs TOOLS EARTH");
const need = createRequire(`${TOOLS}/here.js`);
const { createCanvas } = need("@napi-rs/canvas");
const topo = need("topojson-client");
const world = JSON.parse(readFileSync(need.resolve("world-atlas/countries-50m.json"), "utf8"));
const earth = (name) => JSON.parse(readFileSync(`${EARTH}/${name}.geojson`, "utf8")).features;
const out = new URL("../assets/town/globe/", import.meta.url).pathname;
mkdirSync(out, { recursive: true });

const shapes = world.objects.countries;
const near = topo.neighbors(shapes.geometries);
const lands = topo.feature(world, shapes).features;
const called = lands.map((l) => l.properties.name);
const lines = (g) => (!g ? [] : g.type === "LineString" ? [g.coordinates] : g.coordinates);
/** A ring that goes over the end of the map goes on past it. One that goes round a pole is closed there. */
function whole(ring) {
  let turn = 0;
  const all = ring.map(([a, b], i) => {
    const step = i ? a - ring[i - 1][0] : 0;
    if (Math.abs(step) > 180) turn -= Math.sign(step) * 360;
    return [a + turn, b];
  });
  if (!turn) return all;
  const pole = 90 * Math.sign(all[0][1]);
  return [...all, [all.at(-1)[0], pole], [all[0][0], pole], all[0]];
}
const polygons = (g) =>
  (g.type === "Polygon" ? [g.coordinates] : g.coordinates).map((rings) => rings.map(whole));
/** The same number for the same thing every time, between 0 and 1. */
const seed = (i) => (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1;

// ---- The map, painted
const [W, H] = [8192, 4096];
const X = (lon) => ((lon + 180) / 360) * W;
const Y = (lat) => ((90 - lat) / 180) * H;
const SEA = ["#5d95b0", "#2c7394", "#47809c"];
const HUES = ["#86a865", "#d3b36c", "#bf8a63", "#93b294", "#b5a075", "#a8b874", "#cc9d78"];
const ICE = { Antarctica: "#e9eef0", Greenland: "#dfe8ea" };
/** What is painted, and named, like the country it is in. */
const PART_OF = { Somaliland: "Somalia", "N. Cyprus": "Cyprus" };

// Neighbours never share a colour. Those with the most neighbours choose first.
const hue = [];
for (const i of lands.map((_, i) => i).sort((a, b) => near[b].length - near[a].length)) {
  const taken = new Set(near[i].map((j) => hue[j]));
  hue[i] = (HUES.findIndex((_, q) => !taken.has((q + i) % HUES.length)) + i) % HUES.length;
}
for (const [part, whole] of Object.entries(PART_OF)) hue[called.indexOf(part)] = hue[called.indexOf(whole)];

const canvas = createCanvas(W, H);
const c = canvas.getContext("2d");
/** Draws along points. Where the map ends on one side it goes on at the other, and no line crosses it. */
const along = (points) => {
  points.forEach(([a, b], i) => {
    if (i && Math.abs(a - points[i - 1][0]) < 180) c.lineTo(X(a), Y(b));
    else c.moveTo(X(a), Y(b));
  });
};
const trace = (geometry) => {
  // Once more on each side, for what goes over the end of the map.
  for (const polygon of polygons(geometry))
    for (const ring of polygon)
      for (const by of [-360, 0, 360]) {
        const there = ring.map(([a, b]) => [a + by, b]);
        if (there.some(([a]) => a > -181 && a < 181))
          there.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](X(a), Y(b)));
      }
};
const shape = (geometry) => {
  c.beginPath();
  trace(geometry);
};

const sea = c.createLinearGradient(0, 0, 0, H);
SEA.forEach((colour, i) => {
  sea.addColorStop(i / 2, colour);
});
c.fillStyle = sea;
c.fillRect(0, 0, W, H);
// Shallow water along the shore.
c.lineJoin = "round";
for (const [wide, colour] of [
  [64, "rgba(120,200,215,.10)"],
  [40, "rgba(130,210,220,.14)"],
  [20, "rgba(170,228,230,.24)"],
]) {
  c.strokeStyle = colour;
  c.lineWidth = wide;
  for (const l of lands) {
    shape(l.geometry);
    c.stroke();
  }
}
lands.forEach((l, i) => {
  shape(l.geometry);
  c.fillStyle = ICE[called[i]] ?? HUES[hue[i]];
  c.fill("evenodd");
});
// Soft strokes of a brush, light and dark, only on the land.
c.save();
c.beginPath();
for (const l of lands) trace(l.geometry);
c.clip("evenodd");
c.lineCap = "round";
for (let i = 0; i < 5200; i++) {
  const [a, b, l] = [seed(i) * W, seed(i + 7e3) * H, 40 + seed(i + 3e3) * 150];
  c.strokeStyle = seed(i + 9e3) > 0.5 ? "rgba(255,246,214,.07)" : "rgba(50,40,70,.06)";
  c.lineWidth = 12 + seed(i + 1e3) * 34;
  c.beginPath();
  c.moveTo(a, b);
  c.quadraticCurveTo(a + l * 0.5, b - l * 0.16, a + l, b + l * 0.06);
  c.stroke();
}
c.restore();
// The large lakes.
const shores = [];
for (const { geometry } of earth("ne_50m_lakes")) {
  const size = Math.max(
    ...polygons(geometry).map(([ring]) => {
      const [xs, ys] = [0, 1].map((k) => ring.map((p) => p[k]));
      return (Math.max(...xs) - Math.min(...xs)) * (Math.max(...ys) - Math.min(...ys));
    }),
  );
  if (size < 0.9) continue;
  shores.push(...polygons(geometry).flat());
  shape(geometry);
  c.fillStyle = "#5fa3b8";
  c.fill("evenodd");
  c.strokeStyle = "rgba(34,60,78,.7)";
  c.lineWidth = 2.4;
  c.stroke();
}
// The borders. One that is disputed, or that somebody claims, isn't here: it is dashed, and the app draws it (lines.ts).
const disputed = earth("ne_50m_admin_0_boundary_lines_disputed_areas").flatMap((f) => lines(f.geometry));
const spots = new Set();
const cell = (a, b) => `${Math.round(a * 20)},${Math.round(b * 20)}`;
for (const line of disputed)
  for (let i = 1; i < line.length; i++) {
    const [[a, b], [p, q]] = [line[i - 1], line[i]];
    const n = Math.ceil(Math.hypot(p - a, q - b) / 0.03);
    for (let k = 0; k <= n; k++)
      for (const [dx, dy] of [
        [0, 0],
        [1, 0],
        [-1, 0],
        [0, 1],
        [0, -1],
      ])
        spots.add(cell(a + ((p - a) * k) / n + dx * 0.05, b + ((q - b) * k) / n + dy * 0.05));
  }
const open = (l) =>
  ["Kosovo", "W. Sahara", "Palestine", "Siachen Glacier", ...Object.keys(PART_OF)].includes(l);
const solid = [];
for (const line of topo.mesh(
  world,
  shapes,
  (a, b) => a !== b && !open(a.properties.name) && !open(b.properties.name),
).coordinates)
  solid.push(line);
c.strokeStyle = "rgba(48,38,52,.62)";
c.lineWidth = 3.2;
c.beginPath();
for (const line of solid)
  for (let i = 1; i < line.length; i++) {
    const [p, q] = [line[i - 1], line[i]];
    if (spots.has(cell(...p)) && spots.has(cell(...q))) continue;
    along([p, q]);
  }
c.stroke();
// The equator.
c.strokeStyle = "rgba(255,250,230,.55)";
c.lineWidth = 5;
c.setLineDash([26, 20]);
c.beginPath();
c.moveTo(0, H / 2);
c.lineTo(W, H / 2);
c.stroke();
c.setLineDash([]);
c.strokeStyle = "rgba(34,30,48,.85)";
c.beginPath();
for (const line of topo.mesh(world, shapes, (a, b) => a === b).coordinates) along(line);
c.stroke();
const half = createCanvas(W / 2, H / 2);
const h = half.getContext("2d");
h.imageSmoothingQuality = "high";
h.drawImage(canvas, 0, 0, W / 2, H / 2);
writeFileSync(`${out}map.webp`, half.toBuffer("image/webp", 84));

// ---- The shape of every country, and its name
/** Names that are said here in another way than the list of Unicode has them, and those that it doesn't have. */
const SAID = {
  Kosovo: "קוסובו",
  Myanmar: "מיאנמר",
  "Dem. Rep. Congo": "הרפובליקה הדמוקרטית של קונגו",
  Congo: "הרפובליקה של קונגו",
  "Hong Kong": "הונג קונג",
  Macao: "מקאו",
  "South Korea": "דרום קוריאה",
  "North Korea": "צפון קוריאה",
};
const hebrew = new Intl.DisplayNames(["he"], { type: "region" });
/** Points that a line can go without: nothing moves by more than `far` degrees. */
function thin(points, far) {
  const keep = new Uint8Array(points.length);
  keep[0] = keep[points.length - 1] = 1;
  const todo = [[0, points.length - 1]];
  for (let at = todo.pop(); at; at = todo.pop()) {
    const [a, b] = at;
    const [[x0, y0], [x1, y1]] = [points[a], points[b]];
    const long = (x1 - x0) ** 2 + (y1 - y0) ** 2;
    let [most, i] = [far, -1];
    for (let k = a + 1; k < b; k++) {
      const [x, y] = points[k];
      const t = long ? Math.min(1, Math.max(0, ((x - x0) * (x1 - x0) + (y - y0) * (y1 - y0)) / long)) : 0;
      const d = Math.hypot(x - x0 - t * (x1 - x0), y - y0 - t * (y1 - y0));
      if (d > most) [most, i] = [d, k];
    }
    if (i < 0) continue;
    keep[i] = 1;
    todo.push([a, i], [i, b]);
  }
  return points.filter((_, i) => keep[i]);
}
/** Twice the area of a ring, in degrees, and its middle. */
function middle(ring) {
  let [area, x, y] = [0, 0, 0];
  for (let i = 0; i < ring.length; i++) {
    const [[a, b], [p, q]] = [ring[i], ring[(i + 1) % ring.length]];
    const k = a * q - p * b;
    area += k;
    x += (a + p) * k;
    y += (b + q) * k;
  }
  return area ? { area: Math.abs(area), at: [x / 3 / area, y / 3 / area] } : { area: 0, at: ring[0] };
}
const byName = new Map();
lands.forEach((l, i) => {
  const name = PART_OF[called[i]] ?? called[i];
  byName.set(name, [...(byName.get(name) ?? []), i]);
});
// Every line of the map is kept once, also where two countries share it: so it is the same line on both sides, and a
// closer look costs nothing more. A country is the list of its lines.
/** What a line is: a shore, a border, a dashed one that is disputed, or one that isn't drawn because a dashed one is there. */
const [SHORE, BORDER, DASHED, BARE] = [0, 1, 2, 3];
const {
  scale: [sx, sy],
  translate: [tx, ty],
} = world.transform;
const arcs = world.arcs.map((arc) => {
  let [x, y] = [0, 0];
  return arc.map(([p, q]) => {
    x += p;
    y += q;
    return [x * sx + tx, y * sy + ty];
  });
});
const partsOf = ({ type, arcs: all }) => (type === "Polygon" ? [all] : all).flat();
const users = arcs.map(() => []);
shapes.geometries.forEach((g, i) => {
  for (const ring of partsOf(g)) for (const a of ring) users[a < 0 ? ~a : a].push(i);
});
const large = lands.map((l) => Math.max(...polygons(l.geometry).map(([ring]) => middle(ring).area)));
/** How far a line may move, in degrees: less than a pixel at the closest look. */
const LEAST = 0.02;
const strokes = { kinds: [], counts: [], first: [], dx: [], dy: [] };
/** Writes a line down in hundredths of a degree, in steps that fit a byte, and gives its number. */
function write(line, kind, far = LEAST) {
  const { dx: fx, dy: fy, kinds, counts, first } = strokes;
  // Over the end of the map it goes on past it.
  let turn = 0;
  const points = line.map(([a, b], i) => {
    const step = i ? a - line[i - 1][0] : 0;
    if (Math.abs(step) > 180) turn -= Math.sign(step) * 360;
    return [a + turn, b];
  });
  const round = Math.hypot(points[0][0] - points.at(-1)[0], points[0][1] - points.at(-1)[1]) < 1e-9;
  const thinner = thin(points, far);
  // An island that would be only a line stays as it is.
  const few = (round && thinner.length < 4 ? points : thinner).map((p) => p.map((v) => Math.round(v * 100)));
  const from = fx.length;
  first.push(...few[0]);
  for (let i = 1; i < few.length; i++) {
    const [[a, b], [p, q]] = [few[i - 1], few[i]];
    const n = Math.ceil(Math.max(Math.abs(p - a), Math.abs(q - b)) / 127);
    const on = (k) => [Math.round(a + ((p - a) * k) / n), Math.round(b + ((q - b) * k) / n)];
    for (let k = 1; k <= n; k++) {
      fx.push(on(k)[0] - on(k - 1)[0]);
      fy.push(on(k)[1] - on(k - 1)[1]);
    }
  }
  counts.push(fx.length - from);
  return kinds.push(kind) - 1;
}
/** The pieces of each line of the source: it is cut where a dispute begins or ends. */
const pieces = arcs.map((arc, i) => {
  if (!users[i].length) return [];
  const two = users[i].map((u) => called[u]);
  const apart = two.length > 1 && two.some(open);
  const kind = two.length < 2 ? SHORE : apart ? DASHED : BORDER;
  const far = Math.min(LEAST, ...users[i].map((u) => Math.sqrt(large[u]) / 40));
  if (two.length < 2) return [write(arc, kind, far)];
  const there = arc.map((p) => spots.has(cell(...p)));
  const list = [];
  let from = 0;
  for (let k = 1; k < arc.length; k++) {
    const bare = there[k - 1] && there[k];
    const next = k + 1 < arc.length ? there[k] && there[k + 1] : !bare;
    if (bare === next) continue;
    list.push(write(arc.slice(from, k + 1), bare ? BARE : kind, far));
    from = k;
  }
  return list;
});
for (const line of disputed) write(line, DASHED);
for (const ring of shores) write(ring, SHORE);

/**
 * Where the name of a country stands best: the point of its largest part that has the most room to its sides, because a
 * name is wide. It is always inside, and the middle of a bent country, such as Norway, isn't.
 */
function room(ring) {
  const cos = Math.max(0.2, Math.cos((middle(ring).at[1] * Math.PI) / 180));
  // A name is as high as a part of its width, so up and down count for more.
  const line = ring.map(([x, y]) => [x * cos, y * 2.2]);
  const [xs, ys] = [0, 1].map((k) => line.map((p) => p[k]));
  const far = (x, y) => {
    let [is, least] = [false, 9e9];
    for (let i = 0, j = line.length - 1; i < line.length; j = i++) {
      const [[a, b], [p, q]] = [line[j], line[i]];
      if (q > y !== b > y && x < ((a - p) * (y - q)) / (b - q) + p) is = !is;
      const [u, v] = [p - a, q - b];
      const t = Math.min(1, Math.max(0, ((x - a) * u + (y - b) * v) / (u * u + v * v || 1)));
      least = Math.min(least, Math.hypot(x - a - u * t, y - b - v * t));
    }
    return is ? least : -least;
  };
  let [x, y] = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  let step = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys)) / 2;
  for (let n = 0; n < 7; n++, step *= 0.25) {
    let best = [far(x, y), x, y];
    for (let i = -8; i <= 8; i++)
      for (let k = -8; k <= 8; k++) {
        const [p, q] = [x + (i * step) / 8, y + (k * step) / 8];
        const d = far(p, q);
        if (d > best[0]) best = [d, p, q];
      }
    [, x, y] = best;
  }
  return [x / cos, y / 2.2];
}

const list = [];
const refs = [];
const lengths = [];
for (const [name, all] of byName) {
  const code = all.map((i) => lands[i].id).find(Boolean);
  const region = code && new Intl.Locale(`und-${code}`).region;
  const said = SAID[name] ?? (region && hebrew.of(region));
  // What nobody lives in and has no name of its own, such as a glacier that two countries claim.
  if (!said || name === "Indian Ocean Ter." || name === "Ashmore and Cartier Is.") continue;
  const big = all
    .flatMap((i) => polygons(lands[i].geometry).flat())
    .map((r) => ({ ring: r.slice(0, -1), ...middle(r.slice(0, -1)) }))
    .sort((a, b) => b.area - a.area)[0];
  const rings = all.flatMap((i) => partsOf(shapes.geometries[i]));
  for (const ring of rings) {
    const mine = ring.flatMap((a) => (a < 0 ? pieces[~a].map((p) => ~p).reverse() : pieces[a]));
    lengths.push(mine.length);
    refs.push(...mine);
  }
  list.push({
    id: region ?? { Kosovo: "XK" }[name],
    name: said,
    rings: rings.length,
    at: big.at.map((v) => Math.round(v * 10) / 10),
    says: room(big.ring).map((v) => Math.round(v * 20) / 20),
  });
}
const heads = { lands: list };
const slots = {
  first: Int16Array.from(strokes.first),
  counts: Uint16Array.from(strokes.counts),
  refs: Int16Array.from(refs),
  lengths: Uint16Array.from(lengths),
  kinds: Uint8Array.from(strokes.kinds),
  dx: Int8Array.from(strokes.dx),
  dy: Int8Array.from(strokes.dy),
};
let at = 0;
for (const [key, v] of Object.entries(slots)) {
  heads[key] = { at, type: v.constructor.name.slice(0, -5).toLowerCase(), size: [v.length] };
  at += Math.ceil(v.byteLength / 4) * 4;
}
let text = JSON.stringify(heads);
text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
const long = Buffer.byteLength(text);
const file = Buffer.alloc(4 + long + at);
file.writeUInt32LE(long, 0);
file.write(text, 4);
for (const [key, v] of Object.entries(slots))
  Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(file, 4 + long + heads[key].at);
writeFileSync(`${out}lands.bin`, gzipSync(file, { level: 9 }));
console.log(list.length, "countries,", strokes.counts.length, "lines,", strokes.dx.length, "steps");
