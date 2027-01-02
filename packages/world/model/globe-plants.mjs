// What grows at the foot of the low wall of a country on the globe and over it, and at the end of its ground in the near painting, so
// that neither ends in a line. Grass is drawn here, in a few tones and with a thin dark line. The large thing is out
// of the near painting of the country itself: PAINTED/ID/prop.png, such as an agave or a crate of tulips.
//   node packages/world/model/globe-plants.mjs SHARP PAINTED [look.jpg] canada=ca mexico=mx ...
// The result is plants.avif in packages/world/assets/town/globe-NAME/, a strip of LONG x HIGH that goes on over its own edge.
import { createRequire } from "node:module";
import { pathToFileURL } from "node:url";

/** The strip: ten metres of the wall. */
const LONG = 2048;
const HIGH = 380;

export const seeded = (seed) => () => {
  seed = (seed * 1103515245 + 12345) & 0x7fffffff;
  return seed / 0x7fffffff;
};
const f = (v) => v.toFixed(1);

/** One blade: from its foot, so high, leaning to one side, and so broad. */
const blade = (x, y, h, lean, w, fill, line) => {
  const [tx, ty] = [x + lean, y - h];
  const [cx, cy] = [x + lean * 0.25, y - h * 0.62];
  return `<path d="M${f(x - w / 2)} ${f(y)}Q${f(cx - w / 2)} ${f(cy)} ${f(tx)} ${f(ty)}Q${f(cx + w / 2)} ${f(cy)} ${f(x + w / 2)} ${f(y)}Z" fill="${fill}" stroke="${line}" stroke-width="${f(w * 0.13)}" stroke-linejoin="round"/>`;
};

const draw = {
  /** Grass. */
  tuft(rnd, s, { grass, line }) {
    const n = 11 + Math.floor(rnd() * 7);
    const all = Array.from({ length: n }, (_, i) => {
      const k = i / (n - 1) - 0.5;
      return { k, h: s * (0.5 + 0.5 * rnd()) * (1 - Math.abs(k) * 0.7), far: rnd() };
    }).sort((a, b) => b.h - a.h);
    return all
      .map(({ k, h, far }, i) =>
        blade(
          k * s * 0.55,
          0,
          h,
          k * s * (0.9 + far * 0.5),
          s * 0.07,
          grass[Math.min(grass.length - 1, Math.floor((i / n) * grass.length))],
          line,
        ),
      )
      .join("");
  },
};

const LINE = "#2b2118";
/**
 * What grows where. The middle of the strip is clear of whoever stands there and of the history. `row`: the thing, its place along the strip, its height, and how high above the ground its foot is. `bank`: where
 * the ground of the near painting ends, and grass grows along it: the left side from this x and y on, and the right
 * one up to this x and from this y on, in parts of near-l.png and near-r.png.
 */
export const places = {
  ca: {
    tones: { grass: ["#4d5f2c", "#6f8238", "#9aa64b"], line: LINE },
    bank: { left: [0.45, 0.7], right: [0.34, 0.69] },
    row: [
      ["prop", 820, 176, 0],
      ["tuft", 630, 96, 0],
      ["tuft", 1010, 110, 0],
      ["tuft", 80, 78, 128],
      ["tuft", 160, 60, 128],
      ["prop", 1230, -110, 0],
      ["tuft", 1120, 90, 0],
      ["tuft", 1340, 72, 0],
      ["tuft", 1900, 66, 128],
    ],
  },
  mx: {
    tones: {
      grass: ["#6d6a33", "#8f8a42", "#b9ad62"],
      line: "#3a2415",
    },
    bank: { left: [0.7, 0.77], right: [0.2, 0.78] },
    row: [
      ["prop", 820, 300, 0],
      ["tuft", 870, 60, 0],
      ["tuft", 785, 52, 0],
      ["tuft", 710, 58, 0],
      ["tuft", 130, 66, 128],
      ["prop", 1250, -160, 0],
      ["tuft", 1210, 54, 0],
      ["tuft", 1285, 48, 0],
      ["tuft", 1360, 62, 0],
      ["tuft", 1890, 56, 128],
    ],
  },
  nl: {
    tones: { grass: ["#4f6d2b", "#6c8f38", "#97b352"], line: LINE },
    bank: { left: [0.6, 0.8], right: [0.3, 0.83] },
    row: [
      ["prop", 830, 262, 0],
      ["tuft", 644, 84, 0],
      ["tuft", 700, 74, 0],
      ["tuft", 760, 56, 0],
      ["tuft", 940, 60, 0],
      ["tuft", 1020, 88, 0],
      ["tuft", 110, 72, 128],
      ["prop", 1250, -150, 0],
      ["tuft", 1135, 66, 0],
      ["tuft", 1220, 46, 0],
      ["tuft", 1370, 72, 0],
      ["tuft", 1900, 60, 128],
    ],
  },
  us: {
    tones: {
      grass: ["#8a7038", "#b0924a", "#d5bb74"],
      line: "#3a2012",
    },
    bank: { left: [0.5, 0.73], right: [0.2, 0.73] },
    row: [
      ["prop", 810, 290, 0],
      ["tuft", 760, 54, 0],
      ["tuft", 870, 66, 0],
      ["tuft", 700, 76, 0],
      ["tuft", 100, 72, 128],
      ["prop", 1260, -150, 0],
      ["tuft", 1370, 86, 0],
      ["tuft", 1220, 50, 0],
      ["tuft", 1310, 56, 0],
      ["tuft", 1900, 58, 128],
    ],
  },
  // The wall here is high grass already.
  mg: {
    tones: {
      grass: ["#8a6c2c", "#b8953f", "#dcc06a"],
      line: "#3a2012",
    },
    bank: { left: [0.7, 0.78], right: [0.25, 0.72] },
  },
};

/** One of them, with a soft shadow under it. */
export const plant = (rnd, kind, x, y, s, tones, shade = 0.34) =>
  `<g transform="translate(${f(x)} ${f(y)})"><ellipse cx="${f(s * 0.08)}" cy="${f(s * 0.01)}" rx="${f(s * 0.66)}" ry="${f(s * 0.08)}" fill="#1c1420" opacity="${shade}"/><g transform="scale(${rnd() < 0.5 ? -1 : 1} 1)">${draw[kind](rnd, s, tones)}</g></g>`;

/** How far the ground of one side reaches, and what grows along its end: RGBA, in place. Returns an SVG to lay over it. */
export function bank(px, w, h, left, id) {
  const { tones, bank: b } = places[id];
  const [x0, y0] = left ? [b.left[0] * w, b.left[1] * h] : [b.right[0] * w, b.right[1] * h];
  const inside = (x, y) => y > y0 && (left ? x > x0 : x < x0);
  const rnd = seeded(id.charCodeAt(0) * 7 + id.charCodeAt(1) + (left ? 0 : 50));
  // How far each point of the ground is from where nothing is.
  const far = new Float32Array(w * h).fill(99);
  for (let y = Math.floor(y0); y < h; y++)
    for (let x = 0; x < w; x++) if (inside(x, y) && px[(y * w + x) * 4 + 3] < 110) far[y * w + x] = 0;
  const near = (i, j, d) => {
    if (far[j] + d < far[i]) far[i] = far[j] + d;
  };
  for (let y = Math.max(1, Math.floor(y0) - 30); y < h; y++)
    for (let x = 1; x < w - 1; x++)
      for (const [dx, dy, d] of [
        [-1, 0, 1],
        [0, -1, 1],
        [-1, -1, 1.41],
        [1, -1, 1.41],
      ])
        near(y * w + x, (y + dy) * w + x + dx, d);
  for (let y = h - 2; y > y0 - 30; y--)
    for (let x = w - 2; x > 0; x--)
      for (const [dx, dy, d] of [
        [1, 0, 1],
        [0, 1, 1],
        [1, 1, 1.41],
        [-1, 1, 1.41],
      ])
        near(y * w + x, (y + dy) * w + x + dx, d);
  const spots = [];
  for (let y = Math.floor(y0); y < h; y++)
    for (let x = 0; x < w; x++) {
      const i = y * w + x;
      const d = far[i];
      if (d <= 0 || d > 26) continue;
      if (d < 2 && inside(x, y)) spots.push([x, y]);
      const k = Math.min(1, (d + 5 * Math.sin(x * 0.19) * Math.sin(y * 0.23 + x * 0.05)) / 20);
      px[i * 4 + 3] *= Math.max(0, k) ** 1.3;
    }
  // Along the end, closer together than they are long, and no two in one place.
  const taken = [];
  for (const [x, y] of spots.sort(() => rnd() - 0.5)) {
    if (taken.some((t) => Math.hypot(t[0] - x, (t[1] - y) * 1.6) < 36)) continue;
    taken.push([x, y]);
  }
  const body = taken
    .filter(() => rnd() < 0.82)
    .sort((p, q) => p[1] - q[1])
    .map(([x, y]) => {
      return plant(rnd, "tuft", x + (left ? -6 : 6), y + 5, 30 + rnd() * 30, tones, 0.22);
    })
    .join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}">${body}</svg>`;
}

/** Blending asks for the colour beside an edge too: it goes on outwards where nothing is. RGBA, in place. */
export function bleed(px, w, h) {
  for (const r of [3, 12, 48]) {
    const sum = [0, 1, 2, 3].map(() => new Float32Array(w * h));
    for (let i = 0; i < w * h; i++) {
      const a = px[i * 4 + 3] / 255;
      for (let c = 0; c < 3; c++) sum[c][i] = px[i * 4 + c] * a;
      sum[3][i] = a;
    }
    const line = new Float32Array(Math.max(w, h));
    const run = (all, start, step, n) => {
      let s = 0;
      for (let i = 0; i < n; i++) line[i] = all[start + i * step];
      for (let i = -r; i < n; i++) {
        s += i + r < n ? line[i + r] : 0;
        if (i - r - 1 >= 0) s -= line[i - r - 1];
        if (i >= 0) all[start + i * step] = s;
      }
    };
    for (const all of sum) {
      for (let y = 0; y < h; y++) run(all, y * w, 1, w);
      for (let x = 0; x < w; x++) run(all, x, w, h);
    }
    for (let i = 0; i < w * h; i++) {
      if (px[i * 4 + 3] > 8 || px[i * 4] + px[i * 4 + 1] + px[i * 4 + 2] > 0 || sum[3][i] < 0.02) continue;
      for (let c = 0; c < 3; c++) px[i * 4 + c] = Math.min(255, Math.max(1, sum[c][i] / sum[3][i]));
    }
  }
}

/** AVIF that keeps the colours also where nothing is seen. */
export async function soft(sharp, image, file, quality) {
  const { data, info } = await sharp(image).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  for (let i = 0; i < data.length; i += 4) if (data[i + 3] <= 8) data.fill(0, i, i + 4);
  bleed(data, info.width, info.height);
  const raw = { width: info.width, height: info.height, channels: 4 };
  return (await sharp(data, { raw }).avif({ quality, effort: 5 }).toFile(file)).size;
}

const strip = async (sharp, from, id) => {
  const { tones, row } = places[id];
  const rnd = seeded(id.charCodeAt(0) * 91 + id.charCodeAt(1));
  const foot = (up) => HIGH - 12 - up;
  const layers = [];
  const svg = (body) =>
    Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${LONG}" height="${HIGH}">${body}</svg>`);
  // The large things first, with their shadow, and the grass before them.
  for (const [kind, x, s, up] of row) {
    if (kind !== "prop") continue;
    // A height below nothing: turned the other way.
    const one = sharp(`${from}/${id}/prop.png`)
      .resize(null, Math.abs(s), { kernel: "lanczos3" })
      .flop(s < 0);
    const { data, info } = await one.png().toBuffer({ resolveWithObject: true });
    layers.push({
      input: svg(
        `<ellipse cx="${x + 10}" cy="${foot(up)}" rx="${info.width * 0.53}" ry="10" fill="#1c1420" opacity=".4"/>`,
      ),
      left: 0,
      top: 0,
    });
    layers.push({ input: data, left: Math.round(x - info.width / 2), top: foot(up) + 4 - info.height });
  }
  const grass = row
    .filter(([kind]) => kind !== "prop")
    .map(([kind, x, s, up]) => plant(rnd, kind, x, foot(up) + 4, s, tones, up ? 0.2 : 0.36));
  layers.push({ input: svg(grass.join("")), left: 0, top: 0 });
  return sharp({ create: { width: LONG, height: HIGH, channels: 4, background: "#0000" } })
    .composite(layers)
    .png()
    .toBuffer();
};

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const [, , SHARP, PAINTED, ...rest] = process.argv;
  const sharp = createRequire(`${SHARP}/`)("sharp");
  const look = rest[0]?.endsWith(".jpg") ? rest.shift() : null;
  const seen = [];
  for (const [name, id] of rest.map((n) => n.split("="))) {
    if (!places[id].row) continue;
    const image = await strip(sharp, PAINTED, id);
    const out = new URL(`../assets/town/globe-${name}/plants.avif`, import.meta.url).pathname;
    if (!look) console.log(name, Math.round((await soft(sharp, image, out, 52)) / 1024), "KB");
    seen.push(await sharp(image).flatten({ background: "#b9a58a" }).resize(1500).toBuffer());
  }
  if (look)
    await sharp({ create: { width: 1500, height: 290 * seen.length, channels: 3, background: "#b9a58a" } })
      .composite(seen.map((input, i) => ({ input, left: 0, top: i * 290 })))
      .jpeg()
      .toFile(look);
}
