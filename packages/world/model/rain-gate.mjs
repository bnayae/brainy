// Puts the gate to the bay of the rain cycle in the street of countries, beside those that town.mjs made. The bay belongs to
// its game (src/rain), and so its gate comes from here. After town.mjs made the street again, both of these run again.
//
//   python packages/world/model/rain-board.py  (the board with the word, in the picture of the boards)
//   node packages/world/model/rain-gate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

// Where it is neither hot nor icy, between the sand and the snow: there it rains.
const GATE = { to: "rain", x: -4.5, z: -3.4, turn: 0.42 };
/** Where the board is in the picture of the boards (rain-board.py), and half of its width, height and depth in metres. */
const SIGN = { u: [0.6416, 0.9951], v: [0.3838, 0.4678], half: [1.25, 0.3, 0.05] };

const url = new URL("../assets/town/countries/place.bin", import.meta.url).pathname;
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
  if (i !== place.parts.length - 1) throw new Error("the sign of the bay isn't the last part");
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

// A board on each face of the ring, at its top: between them the ring would hide the foot of the word from whoever stands
// before it. Their edges take the wood next to their frame.
const { lo, step } = { lo: rings.at[0], step: rings.at[1] };
const high = lo[1] + step[1] * 65535;
const [w, h, d] = SIGN.half;
const y = high + h - 0.2;
const face = lo[2] + step[2] * 65535 + d;
const [P, U, S, I] = [[], [], [], []];
const side = (way, corners, [a, b], [c, e] = SIGN.v) => {
  const n = S.length;
  corners.forEach(([px, py, pz], i) => {
    // The one behind is the one in front turned round.
    P.push(way * px * w, y + py * h, way * (face + pz * d));
    U.push(i === 0 || i === 3 ? a : b, i < 2 ? c : e);
    S.push(255);
  });
  I.push(n, n + 1, n + 2, n, n + 2, n + 3);
};
const [u0, u1] = SIGN.u;
const plain = [u0 + 0.001, u0 + 0.006];
for (const way of [1, -1]) {
  side(way, [[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [u0, u1]); // biome-ignore format: a face in a line
  side(way, [[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], plain); // biome-ignore format: the same
  side(way, [[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], plain); // biome-ignore format: the same
  side(way, [[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side(way, [[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side(way, [[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], plain); // biome-ignore format: the same
}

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
const [a, b, c] = all.countries.ground.map(([q, r, s]) => q * GATE.x + r * GATE.z + s);
all.countries.gates[GATE.to] = [(a / c + 1) / 2, (1 - b / c) / 2].map((v) => Math.round(v * 1e4) / 1e4);
writeFileSync(maps, `${JSON.stringify(all, null, 2)}\n`);
// biome keeps the file the way it writes it: npx biome format --write packages/world/src/town/maps.json
console.log(`${Math.round(packed.length / 1000)} KB`, all.countries.gates[GATE.to]);
