// Puts the gate to the street of chemistry in the square, next to those that town.mjs made. It stands where the atom does
// (src/ways/spots.ts), and where there is no atom it is a ring as the others. Its sign is the neon sign of the street,
// seen from the front, in a picture of its own: assets/town/square/neon.webp.
// After town.mjs made the square again it runs again, before or after forge-gate.mjs.
//
//   node packages/world/model/chemistry-gate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

const GATE = { to: "chemistry", x: 4.6, z: -18.6, turn: 0 };
/** Half of its width, height and depth in metres. */
const SIGN = { sheet: "neon", half: [1.5, 0.525, 0.05] };
const ROUND = 0.14;

const url = new URL("../assets/town/square/place.bin", import.meta.url).pathname;
const kinds = { uint8: Uint8Array, uint16: Uint16Array, uint32: Uint32Array };
const raw = gunzipSync(readFileSync(url));
const long = raw.readUInt32LE(0);
const head = JSON.parse(raw.subarray(4, 4 + long).toString());
const { place } = head;
const slots = {};
for (const [key, { at, type, size }] of Object.entries(head))
  if (key !== "place") {
    const Kind = kinds[type];
    const bytes = raw.subarray(4 + long + at, 4 + long + at + size[0] * Kind.BYTES_PER_ELEMENT);
    slots[key] = new Kind(Uint8Array.from(bytes).buffer);
  }

// What an earlier run put there goes first, and those after it move up.
const rings = place.parts.find((p) => p.name === "gate");
const old = place.gates.find((g) => g.to === GATE.to);
if (old) {
  place.gates = place.gates.filter((g) => g !== old);
  rings.spots = rings.spots.filter(([x, , z]) => x !== old.x || z !== old.z);
  const i = place.parts.findIndex((p) => p.name === `sign-to-${GATE.to}`);
  const many = place.parts.length;
  place.parts.splice(i, 1);
  for (const k of "PUSI") {
    for (let j = i; j < many - 1; j++) slots[`${k}${j}`] = slots[`${k}${j + 1}`];
    delete slots[`${k}${many - 1}`];
  }
}

// The ring is the same one again, and so is all that stops one there: it is turned from the first gate to this one.
const first = place.gates[0];
const moved = ([x, z, turn, ...rest]) => {
  const [dx, dz, by] = [x - first.x, z - first.z, GATE.turn - first.turn];
  return [
    GATE.x + dx * Math.cos(by) + dz * Math.sin(by),
    GATE.z - dx * Math.sin(by) + dz * Math.cos(by),
    turn + by,
    ...rest,
  ];
};
const { boxes, solids } = first.stops;
place.gates.push({ ...GATE, stops: { boxes: boxes.map(moved), solids: solids.map(moved) } });
rings.spots.push([GATE.x, 0, GATE.z, GATE.turn]);

// The sign stands on top of the ring, and is read from both sides.
const [lo, step] = rings.at;
const high = lo[1] + step[1] * 65535;
const [w, h, d] = SIGN.half;
const y = high + h - 0.04;
const [P, U, S, I] = [[], [], [], []];
// Its outline goes round the four round corners, from 0 to 1 of the picture.
const outline = [[1, 1], [-1, 1], [-1, -1], [1, -1]].flatMap(([a, b], k) =>
  Array.from({ length: 6 }, (_, n) => {
    const by = ((k + n / 5) * Math.PI) / 2;
    return [a * (w - ROUND) + Math.cos(by) * ROUND, b * (h - ROUND) + Math.sin(by) * ROUND];
  }),
); // biome-ignore format: the corners in a line
const point = (px, py, pz, u, v) => {
  P.push(px, y + py, pz);
  U.push(u, v);
  S.push(255);
  return S.length - 1;
};
for (const face of [1, -1]) {
  const at = ([px, py]) => point(px * face, py, d * face, (px / w + 1) / 2, (py / h + 1) / 2);
  const middle = at([0, 0]);
  const rim = outline.map(at);
  rim.forEach((n, k) => {
    I.push(middle, n, rim[(k + 1) % rim.length]);
  });
}
// Between the two faces runs a line of its frame.
const back = outline.map(([px, py]) => point(px, py, -d, 0.004, 0.5));
const front = outline.map(([px, py]) => point(px, py, d, 0.012, 0.5));
back.forEach((n, k) => {
  const [m, o, q] = [back[(k + 1) % back.length], front[k], front[(k + 1) % front.length]];
  I.push(n, m, q, n, q, o);
});

const squeeze = (v, n) => {
  const least = Array.from({ length: n }, (_, k) => Math.min(...v.filter((_a, i) => i % n === k)));
  const by = least.map((a, k) => (Math.max(...v.filter((_a, i) => i % n === k)) - a) / 65535 || 1);
  return { least, by, data: Uint16Array.from(v, (a, i) => Math.round((a - least[i % n]) / by[i % n])) };
};
const [p, u, i] = [squeeze(P, 3), squeeze(U, 2), place.parts.length];
Object.assign(slots, {
  [`P${i}`]: p.data,
  [`U${i}`]: u.data,
  [`S${i}`]: Uint8Array.from(S),
  [`I${i}`]: Uint16Array.from(I),
});
place.parts.push({
  name: `sign-to-${GATE.to}`,
  sheet: SIGN.sheet,
  spots: [[GATE.x, 0, GATE.z, GATE.turn]],
  at: [p.least, p.by],
  on: [u.least, u.by],
});

// Written as town.mjs writes it.
const names = new Map(Object.entries(kinds).map(([name, Kind]) => [Kind, name]));
const next = { place };
let at = 0;
for (const [key, v] of Object.entries(slots)) {
  next[key] = { at, type: names.get(v.constructor), size: [v.length] };
  at += Math.ceil(v.byteLength / 4) * 4;
}
let text = JSON.stringify(next);
text += " ".repeat((4 - (Buffer.byteLength(text) % 4)) % 4);
const size = Buffer.byteLength(text);
const file = Buffer.alloc(4 + size + at);
file.writeUInt32LE(size, 0);
file.write(text, 4);
for (const [key, v] of Object.entries(slots))
  Buffer.from(v.buffer, v.byteOffset, v.byteLength).copy(file, 4 + size + next[key].at);
const packed = gzipSync(file, { level: 9 });
writeFileSync(url, packed);

// The near map marks it too.
const maps = new URL("../src/town/maps.json", import.meta.url).pathname;
const all = JSON.parse(readFileSync(maps, "utf8"));
const [a, b, c] = all.square.ground.map(([q, r, s]) => q * GATE.x + r * GATE.z + s);
all.square.gates[GATE.to] = [(a / c + 1) / 2, (1 - b / c) / 2].map((v) => Math.round(v * 1e4) / 1e4);
writeFileSync(maps, `${JSON.stringify(all, null, 2)}\n`);
// biome keeps the file the way it writes it: npx biome format --write packages/world/src/town/maps.json
console.log(`${Math.round(packed.length / 1000)} KB`, all.square.gates[GATE.to]);
