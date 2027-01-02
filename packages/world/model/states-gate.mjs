// Puts the gate to the journey on the mountain in the street of chemistry, between the large molecules and the lab with the
// beaker. After town.mjs made the street again, this runs again, in any order with the other gates of that street.
// At the end place.bin is packed again with zopfli, as in README.md, or it grows by a tenth.
//
//   python packages/world/model/states-board.py  (the board)
//   node packages/world/model/states-gate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { open, save, squeeze } from "./place-file.mjs";

const GATE = { to: "states", x: 6, z: -3.4, turn: -0.26 };
/** Half of the width, height and depth of the board in metres. */
const HALF = [1.25, 0.292, 0.05];
/** The frame of the plank, for the edges that one sees from the side. */
const FRAME = [0.003, 0.009];

const url = new URL("../assets/town/chemistry/place.bin", import.meta.url).pathname;
const all = open(url);
const { place } = all;
const name = `sign-to-${GATE.to}`;
const rings = all.parts.find((p) => p.name === "gate");

// What an earlier run put there goes first.
const old = place.gates.find((g) => g.to === GATE.to);
if (old) {
  place.gates = place.gates.filter((g) => g !== old);
  rings.spots = rings.spots.filter(([x, , z]) => x !== old.x || z !== old.z);
  all.parts = all.parts.filter((p) => p.name !== name);
}

// The ring is the same one again, and so is all that stops one there: it is turned from the first gate to this one.
const first = place.gates[0];
const moved = ([x, z, turn, ...rest]) => {
  const [dx, dz, by] = [x - first.x, z - first.z, GATE.turn - first.turn];
  const [s, c] = [Math.sin(by), Math.cos(by)];
  return [GATE.x + dx * c + dz * s, GATE.z - dx * s + dz * c, turn + by, ...rest];
};
const { boxes, solids } = first.stops;
place.gates.push({ ...GATE, stops: { boxes: boxes.map(moved), solids: solids.map(moved) } });
const spot = [GATE.x, 0, GATE.z, GATE.turn];
rings.spots.push(spot);

// The board stands on top of the ring. Its picture is on both sides, and its edges take the frame.
const [w, h, d] = HALF;
const y = rings.at[0][1] + rings.at[1][1] * 65535 + h - 0.07;
const [P, U, I] = [[], [], []];
const side = (corners, [a, b]) => {
  const n = P.length / 3;
  corners.forEach(([px, py, pz], i) => {
    P.push(px * w, y + py * h, pz * d);
    U.push(i === 0 || i === 3 ? a : b, i < 2 ? 0 : 1);
  });
  I.push(n, n + 1, n + 2, n, n + 2, n + 3);
};
// biome-ignore format: a face in a line
for (const [face, across] of [
  [[[-1, -1, 1], [1, -1, 1], [1, 1, 1], [-1, 1, 1]], [0, 1]],
  [[[1, -1, -1], [-1, -1, -1], [-1, 1, -1], [1, 1, -1]], [0, 1]],
  [[[1, -1, 1], [1, -1, -1], [1, 1, -1], [1, 1, 1]], FRAME],
  [[[-1, -1, -1], [-1, -1, 1], [-1, 1, 1], [-1, 1, -1]], FRAME],
  [[[-1, 1, 1], [1, 1, 1], [1, 1, -1], [-1, 1, -1]], FRAME],
  [[[-1, -1, -1], [1, -1, -1], [1, -1, 1], [-1, -1, 1]], FRAME],
]) side(face, across);
const [p, u] = [squeeze(P, 3), squeeze(U, 2)];
all.parts.push({
  name,
  sheet: "journey",
  spots: [spot],
  at: p.at,
  on: u.at,
  own: { P: p.data, U: u.data, S: new Uint8Array(P.length / 3).fill(255), I: Uint16Array.from(I) },
});
const long = save(url, all);

// The near map marks it too.
const maps = new URL("../src/town/maps.json", import.meta.url).pathname;
const near = JSON.parse(readFileSync(maps, "utf8"));
const [a, b, c] = near.chemistry.ground.map(([q, r, s]) => q * GATE.x + r * GATE.z + s);
near.chemistry.gates[GATE.to] = [(a / c + 1) / 2, (1 - b / c) / 2].map((v) => Math.round(v * 1e4) / 1e4);
writeFileSync(maps, `${JSON.stringify(near, null, 2)}\n`);
// biome keeps the file the way it writes it: npx biome format --write packages/world/src/town/maps.json
console.log(`${Math.round(long / 1000)} KB`, near.chemistry.gates[GATE.to]);
