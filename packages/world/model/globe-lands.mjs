// Makes what a country has of its own on the globe: the face it wears when it rises, and its landscape.
//
//   node packages/world/model/globe-lands.mjs TOOLS EARTH PAINTED [NAME…]
//
// TOOLS and EARTH are those of globe.mjs. PAINTED has a folder for each country, by its two letters, with its paintings:
// far.png and far-up.png, near-l.png and near-r.png cut out of their ground, ground.png, a paving that goes on over its own
// edges, and what else `also` names. A country without `edge` has no paintings yet, and gets only its face. The result is packages/world/assets/town/globe-NAME/. Another country is another entry
// in LANDS here, and one in src/town/globe/lands.ts, which says what stands where. (Brazil, the first, has globe-brazil.mjs.)
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { createRequire } from "node:module";

const [, , TOOLS, EARTH, PAINTED, ...only] = process.argv;
if (!PAINTED) throw new Error("node packages/world/model/globe-lands.mjs TOOLS EARTH PAINTED [NAME…]");
const need = createRequire(`${TOOLS}/here.js`);
const { createCanvas, loadImage } = need("@napi-rs/canvas");
const topo = need("topojson-client");
const world = JSON.parse(readFileSync(need.resolve("world-atlas/countries-50m.json"), "utf8"));
const seed = (i) => (((Math.sin(i * 91.7) * 43758.5) % 1) + 1) % 1;
const clamp = (v) => Math.min(1, Math.max(0, v));
const earth = (name) => JSON.parse(readFileSync(`${EARTH}/${name}.geojson`, "utf8")).features;
const [RIVERS, LAKES] = [earth("ne_50m_rivers_lake_centerlines"), earth("ne_50m_lakes")];
const lines = (g) => (!g ? [] : g.type === "LineString" ? [g.coordinates] : g.coordinates);
const polygons = (g) => (g.type === "Polygon" ? [g.coordinates] : g.coordinates);
/** How far a point is from a line of points, in degrees. */
const from = (points) => (a, b) => {
  let least = 1e9;
  for (let i = 1; i < points.length; i++) {
    const [[p, q], [r, s]] = [points[i - 1], points[i]];
    const [u, v] = [r - p, s - q];
    const t = clamp(((a - p) * u + (b - q) * v) / (u * u + v * v || 1));
    least = Math.min(least, Math.hypot(a - p - u * t, b - q - v * t));
  }
  return least;
};
const river = (...names) => {
  const near = RIVERS.filter((f) => names.includes(f.properties.name))
    .flatMap((f) => lines(f.geometry))
    .map(from);
  return (a, b) => Math.min(...near.map((n) => n(a, b)));
};
/** An oval on the map: 0 in its middle, 1 at its edge. */
const oval = (a, b, wide, high) => (p, q) => Math.hypot((p - a) / wide, (q - b) / high);

const GREEN = ["#5d8f4c", "#79a656", "#4c7d48", "#8bb05c"];
const FOREST = ["#4f7f4a", "#649653", "#40704a", "#7aa55a"];
const GRASS = ["#d8b765", "#c9a552", "#e3c67a", "#b9a656"];
const SAND = ["#e6c681", "#dcb669", "#efd596", "#d3a95c"];
const ROCK = ["#b08a62", "#9c7a5a", "#c49d70", "#8f7560"];
const LAVA = ["#6d6a68", "#7d7770", "#5b5a5c", "#8a8a72"];
const MOSS = ["#7f9d4e", "#93ac58", "#6c8c4a", "#a5b566"];
const SNOW = ["#f4f6f6", "#e6eef2", "#fbfbf8", "#d9e6ee"];

/**
 * box: from which longitude and latitude, and how many degrees, as in lands.ts. `what` says what grows at a point: one of
 * the four colours above, given a number by chance from 0 to 1. `trees` is where crowns are drawn. `rivers` are painted this
 * wide, by their names in Natural Earth, and `lakes` are those to paint. `peaks` are mountains with snow on top.
 */
const LANDS = {
  japan: {
    id: "jp",
    country: "Japan",
    box: [123, 24, 23.5],
    // Forest on the mountains, fields in the plains of Kanto, Osaka, Nagoya, Niigata and in the east of Hokkaido.
    what: (() => {
      const plains = [
        oval(139.8, 36, 0.9, 0.6),
        oval(136.8, 35.2, 0.5, 0.35),
        oval(135.5, 34.7, 0.35, 0.25),
        oval(139, 37.8, 0.5, 0.35),
        oval(143.6, 43, 0.9, 0.5),
        oval(141.7, 43.3, 0.4, 0.5),
        oval(141, 38.5, 0.3, 0.7),
        oval(130.5, 33.2, 0.35, 0.3),
      ];
      const alps = from([
        [137.5, 35.6],
        [137.7, 36.4],
        [138.2, 36.9],
      ]);
      const north = oval(142.8, 43.5, 0.45, 0.4);
      return (a, b, r) =>
        (alps(a, b) < 0.16 || north(a, b) < 0.7) && r < 0.8
          ? SNOW
          : plains.some((p) => p(a, b) < 0.75 + r * 0.5)
            ? r < 0.6
              ? ["#a9c46c", "#c6cf7c", "#93b65f", "#dcd38c"]
              : GREEN
            : FOREST;
    })(),
    size: 0.42,
    trees: (_a, _b, colours) => colours === FOREST,
    lakes: ["Biwa Ko"],
    peaks: [[138.73, 35.36, 1.1]],
    shadow: "crown",
    edge: { from: "ground", n: 5, dark: 0.92 },
  },
  egypt: {
    id: "eg",
    country: "Egypt",
    box: [24, 21, 13.5],
    // Desert, and fields only along the river and in its delta.
    what: (() => {
      const nile = river("Nile");
      const delta = from([
        [31.1, 30.2],
        [30.6, 31.2],
        [31.6, 31.2],
        [31.1, 30.2],
      ]);
      const middle = from([
        [31.1, 30.4],
        [31.1, 31.3],
      ]);
      const stone = from([
        [34.2, 24],
        [32.8, 27.6],
        [32.2, 29.4],
      ]);
      const sinai = oval(34, 28.7, 0.7, 0.6);
      return (a, b, r) =>
        (nile(a, b) < 0.13 + r * 0.05 && b > 23.9) || delta(a, b) < 0.1 || middle(a, b) < 0.42
          ? GREEN
          : (stone(a, b) < 0.5 || sinai(a, b) < 1) && r < 0.6
            ? ROCK
            : SAND;
    })(),
    size: 0.3,
    dunes: SAND,
    also: { boat: 260 },
    rivers: { Nile: 11, "Damietta Branch": 7, "Rosetta Branch": 7 },
    lakes: ["Lake Nasser"],
    shadow: "palm",
    edge: { from: "ground", n: 4, dark: 0.96 },
  },
  tanzania: {
    id: "tz",
    country: "Tanzania",
    box: [29, -12.2, 12.2],
    // Savanna, and forest in the west, in the south and on the mountains of the east.
    what: (() => {
      const woods = [
        oval(31.2, -6, 1.6, 2.2),
        oval(37, -10, 2.6, 1.1),
        oval(36.3, -8, 0.8, 0.7),
        oval(38.2, -4.9, 0.5, 0.7),
        oval(31.2, -2, 0.9, 0.8),
      ];
      const slopes = [oval(37.35, -3.07, 0.6, 0.45), oval(35.6, -3.2, 0.5, 0.4)];
      return (a, b, r) =>
        slopes.some((w) => w(a, b) < 1)
          ? FOREST
          : woods.some((w) => w(a, b) < 0.55 + r * 0.7)
            ? GREEN
            : GRASS;
    })(),
    size: 0.36,
    trees: (_a, _b, colours, r) => colours !== GRASS || r < 0.18,
    rivers: { Ruvuma: 7, Kagera: 6 },
    lakes: ["Lake Victoria", "Lake Tanganyika", "Lake Malawi", "Lake Rukwa", "Lake Manyara"],
    peaks: [[37.35, -3.07, 0.72, "flat"]],
    shadow: "crown",
    edge: { grass: true },
  },
  peru: {
    id: "pe",
    country: "Peru",
    box: [-82, -19, 19.4],
    // From the sea: a strip of desert, the mountains with snow, and the forest of the Amazon.
    what: (() => {
      const coast = from([
        [-81.3, -4],
        [-81, -6],
        [-79.2, -8.2],
        [-77.3, -12],
        [-76.2, -14],
        [-73.8, -16.2],
        [-70.4, -18.3],
      ]);
      const high = from([
        [-79, -5.2],
        [-77.6, -9],
        [-76, -11.6],
        [-73.6, -13.6],
        [-70.8, -14.8],
        [-69.6, -17],
      ]);
      const snow = [
        oval(-77.55, -9.1, 0.3, 0.65),
        oval(-72.2, -13.5, 1.1, 0.3),
        oval(-71.9, -15.7, 0.8, 0.25),
      ];
      return (a, b, r) =>
        snow.some((s) => s(a, b) < 0.9)
          ? SNOW
          : coast(a, b) < 0.55 + r * 0.25
            ? SAND
            : high(a, b) < 0.8 + r * 0.5
              ? r < 0.7
                ? ROCK
                : MOSS
              : FOREST;
    })(),
    size: 0.46,
    trees: (_a, _b, colours) => colours === FOREST,
    rivers: { Amazonas: 13, Marañón: 9, Ucayali: 10, "Madre de Dios": 6, Purús: 5 },
    lakes: ["Lago Titicaca"],
    also: { bird: 420 },
    shadow: "crown",
    edge: { from: "ground", n: 4, dark: 0.98 },
  },
  israel: {
    id: "il",
    country: "Israel",
    box: [33.6, 29.3, 4.3],
    // Fields along the sea and in the valleys, woods in the north and on the hills, and the desert of the south.
    what: (() => {
      const plain = from([
        [34.6, 31.65],
        [34.85, 32.2],
        [34.95, 32.6],
        [35.1, 32.95],
      ]);
      const valleys = [
        oval(35.3, 32.6, 0.28, 0.1),
        oval(35.6, 33.05, 0.07, 0.2),
        oval(35.52, 32.5, 0.07, 0.12),
      ];
      const woods = [
        oval(35.02, 32.68, 0.13, 0.12),
        oval(35.35, 32.95, 0.25, 0.25),
        oval(35.05, 31.75, 0.16, 0.14),
      ];
      const stone = from([
        [34.6, 30.55],
        [34.95, 30.7],
        [35.05, 31],
      ]);
      const south = oval(34.95, 29.7, 0.25, 0.3);
      return (a, b, r) =>
        b < 31.25 + r * 0.2
          ? stone(a, b) < 0.1 + r * 0.05 || south(a, b) < 1
            ? ROCK
            : SAND
          : plain(a, b) < 0.14 || valleys.some((v) => v(a, b) < 1)
            ? ["#a9c46c", "#c6cf7c", "#93b65f", "#dcd38c"]
            : woods.some((w) => w(a, b) < 0.8 + r * 0.4)
              ? FOREST
              : r < 0.5
                ? GREEN
                : GRASS;
    })(),
    size: 0.085,
    dunes: SAND,
    trees: (_a, _b, colours) => colours === FOREST,
    lakes: ["Sea of Galilee", "Dead Sea"],
    shadow: "crown",
    edge: { from: "ground", n: 5, dark: 0.94 },
  },
  greece: {
    id: "gr",
    country: "Greece",
    box: [19.2, 34.4, 9.8],
    // Woods on the mountains of the north and west, fields in the plains, and dry hills and islands towards the south.
    what: (() => {
      const plains = [
        oval(22.35, 39.55, 0.5, 0.3),
        oval(22.5, 40.65, 0.6, 0.3),
        oval(24.7, 41.05, 0.9, 0.2),
        oval(26.3, 41.4, 0.3, 0.4),
        oval(23.2, 38.4, 0.35, 0.15),
        oval(21.4, 37.8, 0.3, 0.3),
        oval(25.1, 35.1, 0.5, 0.1),
      ];
      const pindus = from([
        [21.2, 40.6],
        [21.2, 39.7],
        [21.8, 38.9],
        [22.3, 38.6],
      ]);
      const north = from([
        [23.3, 41.3],
        [25.3, 41.4],
      ]);
      return (a, b, r) =>
        plains.some((p) => p(a, b) < 1)
          ? ["#a9c46c", "#c6cf7c", "#93b65f", "#dcd38c"]
          : pindus(a, b) < 0.45 + r * 0.3 || north(a, b) < 0.3 + r * 0.2
            ? FOREST
            : b < 38.6 - r
              ? r < 0.45
                ? GRASS
                : ROCK
              : r < 0.6
                ? GREEN
                : GRASS;
    })(),
    size: 0.15,
    trees: (_a, _b, colours) => colours === FOREST,
    shadow: "crown",
    edge: { from: "ground", n: 5, dark: 0.95 },
  },
  norway: {
    id: "no",
    country: "Norway",
    box: [3.5, 57, 31],
    // Forest in the east and around Trondheim, bare mountains along its back, and ice: on Svalbard nearly everywhere.
    what: (() => {
      const back = from([
        [7, 59.6],
        [7.8, 61],
        [9, 62.2],
        [13.5, 65],
        [15.5, 67.2],
        [18.5, 68.6],
        [21.5, 69.6],
      ]);
      const ice = [oval(7.1, 61.65, 0.55, 0.3), oval(6.4, 60.1, 0.25, 0.25), oval(13.9, 66.65, 0.35, 0.2)];
      return (a, b, r) =>
        b > 74
          ? r < 0.72
            ? SNOW
            : ROCK
          : ice.some((i) => i(a, b) < 0.9 + r * 0.2)
            ? SNOW
            : back(a, b) < 0.5 + r * 0.7
              ? r < 0.35
                ? MOSS
                : LAVA
              : b > 69.5
                ? MOSS
                : FOREST;
    })(),
    size: 0.4,
    trees: (_a, _b, colours) => colours === FOREST,
    shadow: "crown",
    edge: { from: "ground", n: 5, dark: 0.95 },
  },
  iceland: {
    id: "is",
    country: "Iceland",
    box: [-24.8, 62.6, 11.6],
    // Green along the sea, dark lava in the middle, and the four large glaciers.
    what: (() => {
      const ice = [
        oval(-16.8, 64.42, 1.25, 0.36),
        oval(-20.1, 64.68, 0.65, 0.2),
        oval(-18.8, 64.82, 0.5, 0.2),
        oval(-19.05, 63.66, 0.45, 0.14),
        oval(-22.2, 66.17, 0.3, 0.09),
      ];
      const middle = oval(-18, 64.95, 3.1, 0.75);
      return (a, b, r) =>
        ice.some((i) => i(a, b) < 0.92 + r * 0.1) ? SNOW : middle(a, b) < 0.6 + r * 0.5 ? LAVA : MOSS;
    })(),
    size: 0.17,
    edge: { from: "ground", n: 5, dark: 0.95 },
  },
};

const N = 1280;
function face({
  box: [west, south, side],
  country,
  what,
  size,
  trees,
  rivers = {},
  lakes = [],
  peaks = [],
  dunes,
}) {
  const canvas = createCanvas(N, N);
  const c = canvas.getContext("2d");
  const px = (lon) => ((lon - west) / side) * N;
  const py = (lat) => ((south + side - lat) / side) * N;
  const own = topo
    .feature(world, world.objects.countries)
    .features.find((f) => f.properties.name === country).geometry;
  const rings = polygons(own).map(([ring]) => ring);
  // Only where it is: the rest of the picture is never seen, but its colour goes on, for the edges.
  const [lats, lons] = [1, 0].map((i) => rings[0].concat(...rings).map((p) => p[i]));
  const [low, high] = [Math.max(south, Math.min(...lats)) - 0.3, Math.max(...lats) + 0.3];
  const [left, right] = [Math.max(west, Math.min(...lons)) - 0.3, Math.max(...lons) + 0.3];
  // On the globe a degree to the east is shorter than one to the north.
  const flat = 1 / Math.cos((((low + high) / 2) * Math.PI) / 180);
  const unit = N / side;
  c.fillStyle = what((left + right) / 2, (low + high) / 2, 0.9)[0];
  c.fillRect(0, 0, N, N);
  const many = Math.min(26000, (((right - left) * (high - low)) / (size * size)) * 9);
  c.globalAlpha = 0.6;
  for (let i = 0; i < many; i++) {
    const [a, b] = [left + seed(i) * (right - left), low + seed(i + 1e4) * (high - low)];
    const r = size * (0.45 + seed(i + 3e4) * 0.75) * unit * 0.5;
    c.fillStyle = what(a, b, seed(i + 2e4))[Math.floor(seed(i + 4e4) * 4)];
    c.beginPath();
    c.ellipse(px(a), py(b), r * 1.5 * flat, r * 0.62, (-0.25 + (seed(i + 6e4) - 0.5) * 0.9) / flat, 0, 7);
    c.fill();
  }
  c.globalAlpha = 1;
  c.lineCap = c.lineJoin = "round";
  // Crowns of trees, dunes and slopes, in ink.
  for (let i = 0; i < many * 0.3; i++) {
    const [a, b] = [left + seed(i + 7e4) * (right - left), low + seed(i + 8e4) * (high - low)];
    const [x, y, r] = [px(a), py(b), size * unit * (0.16 + seed(i) * 0.12)];
    const colours = what(a, b, seed(i + 9e4));
    c.beginPath();
    if (trees?.(a, b, colours, seed(i + 5e4))) {
      c.fillStyle = seed(i + 2e4) > 0.5 ? "rgba(52,96,60,.8)" : "rgba(112,158,82,.85)";
      c.ellipse(x, y, r * flat, r, 0, 0, 7);
      c.fill();
      c.strokeStyle = "rgba(36,54,44,.55)";
      c.lineWidth = 1.4;
      c.beginPath();
      c.ellipse(x, y, r * flat * 1.1, r * 1.1, 0, 0.2, 2.6);
      c.stroke();
    } else if (colours === ROCK || colours === LAVA) {
      if (i % 2) continue;
      // A slope: light on one side, dark on the other.
      for (const [s, fill] of [
        [-1, "rgba(255,240,214,.45)"],
        [1, "rgba(70,48,50,.38)"],
      ]) {
        c.fillStyle = fill;
        c.beginPath();
        c.moveTo(x, y - r * 1.5);
        c.lineTo(x + s * r * 1.3 * flat, y + r * 0.8);
        c.lineTo(x, y + r * 0.4);
        c.fill();
      }
    } else if (colours !== SNOW && i % 3 === 0) {
      c.strokeStyle = colours === dunes ? "rgba(150,102,48,.4)" : "rgba(110,84,44,.38)";
      c.lineWidth = 1.6;
      c.moveTo(x - r * 2 * flat, y);
      c.quadraticCurveTo(x, y - r * (colours === dunes ? 1.6 : 0.4), x + r * 2 * flat, y);
      c.stroke();
    }
  }
  // First all the banks, then all the water, so that one runs into the other.
  for (const [colour, more] of [
    ["rgba(40,66,84,.75)", 4],
    ["#4fa3c4", 0],
    ["rgba(196,236,240,.55)", null],
  ])
    for (const f of RIVERS.filter((f) => rivers[f.properties.name]))
      for (const line of lines(f.geometry)) {
        const wide = rivers[f.properties.name];
        c.strokeStyle = colour;
        c.lineWidth = more === null ? wide * 0.14 : wide + more;
        c.beginPath();
        line.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](px(a), py(b)));
        c.stroke();
      }
  for (const f of LAKES.filter((f) => lakes.includes(f.properties.name))) {
    c.beginPath();
    for (const polygon of polygons(f.geometry))
      for (const ring of polygon) ring.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](px(a), py(b)));
    c.fillStyle = "#4fa3c4";
    c.fill("evenodd");
    c.strokeStyle = "rgba(40,66,84,.75)";
    c.lineWidth = 3;
    c.stroke();
  }
  // Darker towards the border.
  c.beginPath();
  for (const ring of rings) ring.forEach(([a, b], i) => void c[i ? "lineTo" : "moveTo"](px(a), py(b)));
  c.strokeStyle = "rgba(90,60,40,.3)";
  c.lineWidth = 14;
  c.stroke();
  for (const [a, b, wide, top] of peaks) {
    const [x, y, w] = [px(a), py(b), wide * unit];
    const h = w * (top ? 0.62 : 0.8);
    const t = top ? 0.3 : 0.12;
    const slope = (s, u) => [x + s * w * (t + (1 - t) * u ** 1.5), y - h * (1 - u) + h * 0.3];
    c.fillStyle = "#7c7f9c";
    c.beginPath();
    for (let u = 0; u <= 1; u += 0.1) c.lineTo(...slope(-1, u));
    for (let u = 1; u >= 0; u -= 0.1) c.lineTo(...slope(1, u));
    c.closePath();
    c.fill();
    c.fillStyle = "#fbfcfc";
    c.beginPath();
    c.moveTo(...slope(-1, 0));
    c.lineTo(...slope(-1, 0.34));
    for (let j = 1; j < 6; j++) {
      const [l, r] = [slope(-1, 0.34), slope(1, 0.34)];
      c.lineTo(l[0] + ((r[0] - l[0]) * j) / 6, l[1] + (j % 2 ? -h * 0.12 : h * 0.06));
    }
    c.lineTo(...slope(1, 0.34));
    c.lineTo(...slope(1, 0));
    c.fill();
    c.strokeStyle = "rgba(44,40,60,.9)";
    c.lineWidth = 2.6;
    c.beginPath();
    for (let u = 1; u >= 0; u -= 0.1) c.lineTo(...slope(-1, u));
    for (let u = 0; u <= 1; u += 0.1) c.lineTo(...slope(1, u));
    c.stroke();
  }
  return canvas;
}

/** The shadow of a tree on the ground: only how dark it is counts. */
function shadow(kind) {
  const leaf = createCanvas(256, 256);
  const x = leaf.getContext("2d");
  x.scale(0.5, 0.5);
  x.filter = "blur(3px)";
  x.strokeStyle = x.fillStyle = "#000";
  x.lineWidth = 6.5;
  x.lineCap = "round";
  if (kind === "crown") {
    // Twigs with leaves, and light between them.
    for (let i = 0; i < 420; i++) {
      const [a, r] = [seed(i + 11) * 6.283, seed(i + 500) ** 0.6 * 205];
      const s = 6 + seed(i + 900) * 13;
      x.beginPath();
      x.ellipse(256 + Math.cos(a) * r, 256 + Math.sin(a) * r * 0.86, s * 1.4, s, a, 0, 7);
      x.fill();
    }
    return leaf;
  }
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
  return leaf;
}

/** What stands at the end of the ground: a low wall of the same stones with a coping, or tall grass. */
function edge({ from: stones, n, dark, grass }, ground) {
  const [W, H] = [1024, 128];
  const wall = createCanvas(W, H);
  const x = wall.getContext("2d");
  if (grass) {
    x.lineCap = "round";
    for (let i = 0; i < 1500; i++) {
      const [a, t] = [seed(i) * W, i / 1500];
      const long = (0.35 + seed(i + 3e3) * 0.6) * H * (1 - t * 0.35);
      const lean = (seed(i + 5e3) - 0.4) * 46;
      x.strokeStyle = ["#8f7434", "#b08f3e", "#cdaa50", "#e2c469", "#f0d888"][
        Math.min(4, Math.floor(t * 4 + seed(i + 7e3) * 1.6))
      ];
      x.lineWidth = 2.2 + seed(i + 9e3) * 2.6;
      // Once more on both sides, so that it goes on over its own edge.
      for (const by of [-W, 0, W]) {
        x.beginPath();
        x.moveTo(a + by, H + 4);
        x.quadraticCurveTo(a + by + lean * 0.2, H - long * 0.6, a + by + lean, H - long);
        x.stroke();
      }
    }
    return wall;
  }
  if (stones) {
    const [w, h] = [W / n, (W / n) * (ground.height / ground.width)];
    for (let i = 0; i < n; i++) for (let y = 0; y < H; y += h) x.drawImage(ground, i * w, y, w, h);
  }
  x.fillStyle = `rgba(40,30,50,${(1 - dark).toFixed(2)})`;
  x.fillRect(0, 0, W, H);
  // The coping: flat stones in the sun.
  const top = 26;
  x.fillStyle = "rgba(255,244,222,.42)";
  x.fillRect(0, 0, W, top);
  x.fillStyle = "rgba(255,250,236,.35)";
  x.fillRect(0, 0, W, 7);
  x.strokeStyle = "rgba(48,38,44,.85)";
  x.lineWidth = 3;
  for (const y of [1.5, top]) {
    x.beginPath();
    x.moveTo(0, y);
    x.lineTo(W, y);
    x.stroke();
  }
  x.lineWidth = 2.4;
  for (let i = 0; i < 8; i++) {
    const a = i * 128 + 24 + seed(i) * 50;
    x.beginPath();
    x.moveTo(a, 1);
    x.lineTo(a + 2, top);
    x.stroke();
  }
  x.fillStyle = "rgba(50,40,70,.26)";
  x.fillRect(0, top + 1, W, 13);
  x.fillStyle = "rgba(50,40,60,.42)";
  x.fillRect(0, H - 8, W, 8);
  return wall;
}

for (const [name, land] of Object.entries(LANDS)) {
  if (only.length && !only.includes(name)) continue;
  const out = new URL(`../assets/town/globe-${name}/`, import.meta.url).pathname;
  mkdirSync(out, { recursive: true });
  let sum = 0;
  const save = (what, canvas, quality) => {
    const bytes = canvas.toBuffer("image/webp", quality);
    sum += bytes.length;
    writeFileSync(`${out}${what}.webp`, bytes);
  };
  /** A painting at this width, or no larger than this. */
  const painted = async (what, wide) => {
    const image = await loadImage(`${PAINTED}/${land.id}/${what}.png`);
    const canvas = createCanvas(wide, Math.round((wide * image.height) / image.width));
    const x = canvas.getContext("2d");
    x.imageSmoothingQuality = "high";
    x.drawImage(image, 0, 0, canvas.width, canvas.height);
    return canvas;
  };
  save("face", face(land), 62);
  // Without paintings it has only its face, and rises in the street.
  if (!land.edge) {
    console.log(name, Math.round(sum / 1024), "KB, only its face");
    continue;
  }
  save("far", await painted("far", 2048), 74);
  save("far-up", await painted("far-up", 1240), 74);
  const ground = await painted("ground", 640);
  save("ground", ground, 62);
  // Both sides in one picture, each in its half and on its outer edge.
  const [l, r] = await Promise.all(
    ["near-l", "near-r"].map((n) => loadImage(`${PAINTED}/${land.id}/${n}.png`)),
  );
  const k = 0.66;
  const [w, h] = [Math.max(l.width, r.width) * k, Math.max(l.height, r.height) * k].map(Math.round);
  const both = createCanvas(2 * w, h);
  const x = both.getContext("2d");
  x.imageSmoothingQuality = "high";
  x.drawImage(l, 0, h - l.height * k, l.width * k, l.height * k);
  x.drawImage(r, 2 * w - r.width * k, h - r.height * k, r.width * k, r.height * k);
  save("near", both, 76);
  for (const [what, wide] of Object.entries(land.also ?? {})) save(what, await painted(what, wide), 70);
  if (land.shadow) save("shadow", shadow(land.shadow), 40);
  save("edge", edge(land.edge, ground), 78);
  console.log(name, Math.round(sum / 1024), "KB, a side is", (w / h).toFixed(3), "of its height wide");
}
