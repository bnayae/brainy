// Puts the gates to the games of the street of languages there, beside the one that town.mjs made: the hall of the two mirrors,
// and the race by ear. It is done as in rain-gate.mjs. After town.mjs made the street again, all of these run again.
//
//   python packages/world/model/mirrors-board.py LIPS.png  (the board of each, in the picture of the boards)
//   python packages/world/model/race-board.py
//   node packages/world/model/word-gates.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { gunzipSync, gzipSync } from "node:zlib";

/**
 * Each gate with its board: where it is in the picture of the boards, as its script says, and half of its width, height and
 * depth in metres.
 */
const GATES = [
  // On the side of the talk, between it and the stall. Its circle is outside of both (`holds` there), so the button is its own.
  {
    at: { to: "mirrors", x: 8.5, z: 7.8, turn: -1.2 },
    sign: { u: [0.6416, 0.9951], v: [0.3838, 0.4678], half: [1.25, 0.3, 0.05] },
  },
  // By the other wall, across from whoever talks: seen at once when one comes into the street, and nothing else is asked there.
  {
    at: { to: "race", x: -8, z: 13.4, turn: 1.25 },
    sign: { u: [0.6416, 0.9951], v: [0.2861, 0.3701], half: [1.25, 0.3, 0.05] },
  },
];

const url = new URL("../assets/town/languages/place.bin", import.meta.url).pathname;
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

// What an earlier run put there goes first, the last one before the others.
const rings = place.parts.find((p) => p.name === "gate");
for (const { at } of GATES.toReversed()) {
  const old = place.gates.find((g) => g.to === at.to);
  if (!old) continue;
  place.gates = place.gates.filter((g) => g !== old);
  rings.spots = rings.spots.filter(([x, , z]) => x !== old.x || z !== old.z);
  const i = place.parts.findIndex((p) => p.name === `sign-to-${at.to}`);
  if (i !== place.parts.length - 1) throw new Error(`the sign of ${at.to} isn't the last part`);
  place.parts.pop();
  for (const k of "PUSI") delete slots[`${k}${i}`];
}

// The ring is the same one again, and so is all that stops one there: it is turned from the first gate to this one.
const first = place.gates[0];
const squeeze = (v, n) => {
  const low = Array.from({ length: n }, (_, k) => Math.min(...v.filter((_a, i) => i % n === k)));
  const by = low.map((a, k) => (Math.max(...v.filter((_a, i) => i % n === k)) - a) / 65535 || 1);
  return { low, by, data: Uint16Array.from(v, (a, i) => Math.round((a - low[i % n]) / by[i % n])) };
};
for (const { at, sign } of GATES) {
  const moved = ([x, z, turn, ...rest]) => {
    const [dx, dz, by] = [x - first.x, z - first.z, at.turn - first.turn];
    return [
      at.x + dx * Math.cos(by) + dz * Math.sin(by),
      at.z - dx * Math.sin(by) + dz * Math.cos(by),
      turn + by,
      ...rest,
    ];
  };
  const { boxes, solids } = first.stops;
  place.gates.push({ ...at, stops: { boxes: boxes.map(moved), solids: solids.map(moved) } });
  rings.spots.push([at.x, 0, at.z, at.turn]);

  // The board stands on top of the ring. Its picture is on both sides, and its edges take the wood next to its frame.
  const { lo, step } = { lo: rings.at[0], step: rings.at[1] };
  const high = lo[1] + step[1] * 65535;
  const [w, h, d] = sign.half;
  const y = high + h - 0.07;
  const [P, U, S, I] = [[], [], [], []];
  const side = (corners, [a, b], [c, e] = sign.v) => {
    const n = S.length;
    corners.forEach(([px, py, pz], i) => {
      P.push(px * w, y + py * h, pz * d);
      U.push(i === 0 || i === 3 ? a : b, i < 2 ? c : e);
      S.push(255);
    });
    I.push(n, n + 1, n + 2, n, n + 2, n + 3);
  };
  const [u0, u1] = sign.u;
  const plain = [u0 + 0.001, u0 + 0.006];
  side([[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [u0, u1]); // biome-ignore format: a face in a line
  side([[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [u0, u1]); // biome-ignore format: the same
  side([[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], plain); // biome-ignore format: the same
  side([[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side([[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], plain); // biome-ignore format: the same
  side([[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], plain); // biome-ignore format: the same

  const [p, u, i] = [squeeze(P, 3), squeeze(U, 2), place.parts.length];
  Object.assign(slots, {
    [`P${i}`]: p.data,
    [`U${i}`]: u.data,
    [`S${i}`]: Uint8Array.from(S),
    [`I${i}`]: Uint16Array.from(I),
  });
  place.parts.push({
    name: `sign-to-${at.to}`,
    sheet: "boards",
    spots: [[at.x, 0, at.z, at.turn]],
    at: [p.low, p.by],
    on: [u.low, u.by],
  });
}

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

// The near map marks them too.
const maps = new URL("../src/town/maps.json", import.meta.url).pathname;
const all = JSON.parse(readFileSync(maps, "utf8"));
for (const { at } of GATES) {
  const [a, b, c] = all.languages.ground.map(([q, r, s]) => q * at.x + r * at.z + s);
  all.languages.gates[at.to] = [(a / c + 1) / 2, (1 - b / c) / 2].map((v) => Math.round(v * 1e4) / 1e4);
}
writeFileSync(maps, `${JSON.stringify(all, null, 2)}\n`);
// biome keeps the file the way it writes it: npx biome format --write packages/world/src/town/maps.json
console.log(`${Math.round(packed.length / 1000)} KB`, all.languages.gates);
