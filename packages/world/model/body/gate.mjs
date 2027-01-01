// Puts the gate to the street of the body into the living garden, at the end of the path beside the ribs of the whale. After
// town.mjs made the garden again, this runs again too.
//
//   node packages/world/model/body/gate.mjs
import { readFileSync, writeFileSync } from "node:fs";
import { open, save } from "../place-file.mjs";
import { sign } from "./signs.mjs";

const GATE = { to: "body", x: -16.2, z: 12.3, turn: 1.25 };
const file = new URL("../../assets/town/biology/place.bin", import.meta.url).pathname;
const all = open(file);
const { place } = all;
const rings = all.parts.find((p) => p.name === "gate");

// What an earlier run put there goes first.
const old = place.gates.find((g) => g.to === GATE.to);
if (old) {
  place.gates = place.gates.filter((g) => g !== old);
  rings.spots = rings.spots.filter(([x, , z]) => x !== old.x || z !== old.z);
  all.parts = all.parts.filter((p) => p.name !== `sign-to-${GATE.to}`);
}

// The ring is the same one again, and so is all that stops one there: it is turned from the first gate to this one.
const first = place.gates[0];
const by = GATE.turn - first.turn;
const moved = ([x, z, turn, ...rest]) => {
  const [dx, dz] = [x - first.x, z - first.z];
  return [
    GATE.x + dx * Math.cos(by) + dz * Math.sin(by),
    GATE.z - dx * Math.sin(by) + dz * Math.cos(by),
    turn + by,
    ...rest,
  ];
};
const { boxes, solids } = first.stops;
const spot = [GATE.x, 0, GATE.z, GATE.turn];
place.gates.push({ ...GATE, stops: { boxes: boxes.map(moved), solids: solids.map(moved) } });
rings.spots.push(spot);
all.parts.push(sign(GATE.to, "planks", rings, spot));
if (place.pictures && !place.pictures.includes("planks")) place.pictures.push("planks");
console.log(`${Math.round(save(file, all) / 1000)} KB`);

// The near map marks it too.
const maps = new URL("../../src/town/maps.json", import.meta.url).pathname;
const list = JSON.parse(readFileSync(maps, "utf8"));
const [a, b, c] = list.biology.ground.map(([q, r, s]) => q * GATE.x + r * GATE.z + s);
list.biology.gates[GATE.to] = [(a / c + 1) / 2, (1 - b / c) / 2].map((v) => Math.round(v * 1e4) / 1e4);
writeFileSync(maps, `${JSON.stringify(list, null, 2)}\n`);
