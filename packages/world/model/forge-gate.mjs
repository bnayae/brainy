// Puts the gate to the forge in the square, next to those that town.mjs made. The forge isn't one of the painted areas:
// it belongs to its game, and so its gate comes from here. After town.mjs made the square again, both of these run again.
//
//   python packages/world/model/tablet.py      (the slab of marble with the word, in the picture of the boards)
//   node packages/world/model/forge-gate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

const GATE = { to: "forge", x: 10.5, z: 13.9, turn: -1.3 };
/** Where the slab is in the picture of the boards (tablet.py), and half of its width, height and depth in metres. */
const SLAB = { u: [0.6348, 0.9941], v: [0.3164, 0.4766], half: [1.12, 0.5, 0.09] };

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

// What an earlier run put there goes first.
const old = place.gates.find((g) => g.to === GATE.to);
const rings = place.parts.find((p) => p.name === "gate");
if (old) {
  place.gates = place.gates.filter((g) => g !== old);
  rings.spots = rings.spots.filter(([x, , z]) => x !== old.x || z !== old.z);
  const i = place.parts.findIndex((p) => p.name === `sign-to-${GATE.to}`);
  if (i !== place.parts.length - 1) throw new Error("the sign of the forge isn't the last part");
  place.parts.pop();
  for (const k of "PUSI") delete slots[`${k}${i}`];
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

// The slab stands on top of the ring. Its word is on both sides, and its edges take the marble next to its frame.
const { lo, step } = { lo: rings.at[0], step: rings.at[1] };
const high = lo[1] + step[1] * 65535;
const [w, h, d] = SLAB.half;
const y = high + h - 0.07;
const [P, U, S, I] = [[], [], [], []];
const side = (corners, [a, b], [c, e] = SLAB.v) => {
  const n = S.length;
  corners.forEach(([px, py, pz], i) => {
    P.push(px * w, y + py * h, pz * d);
    U.push(i === 0 || i === 3 ? a : b, i < 2 ? c : e);
    S.push(255);
  });
  I.push(n, n + 1, n + 2, n, n + 2, n + 3);
};
const [u0, u1] = SLAB.u;
const plain = [u0 + 0.001, u0 + 0.006];
side([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [u0, u1]); // biome-ignore format: a face in a line
side([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [u0, u1]); // biome-ignore format: the same
side([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], plain); // biome-ignore format: the same
side([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], plain); // biome-ignore format: the same
side([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], plain); // biome-ignore format: the same
side([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], plain); // biome-ignore format: the same

const squeeze = (v, n) => {
  const low = Array.from({ length: n }, (_, k) => Math.min(...v.filter((_a, i) => i % n === k)));
  const by = low.map((a, k) => (Math.max(...v.filter((_a, i) => i % n === k)) - a) / 65535 || 1);
  return { low, by, data: Uint16Array.from(v, (a, i) => Math.round((a - low[i % n]) / by[i % n])) };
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
  sheet: "boards",
  spots: [[GATE.x, 0, GATE.z, GATE.turn]],
  at: [p.low, p.by],
  on: [u.low, u.by],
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
