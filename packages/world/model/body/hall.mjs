// Packs the hall of skeletons (packages/world/src/town/body): what hall.py made and lit, the white cell, and where one walks.
//
//   node packages/world/model/body/hall.mjs SHAPES
//
// SHAPES holds what anatomy.py, plate.py and hall.py wrote. Into packages/world/assets/town/body go things.bin and place.bin.
// ../README.md says how all of it is made again.
import { readFileSync } from "node:fs";
import { open, save } from "../place-file.mjs";
import { ball, tube } from "./forms.mjs";
import { Pack } from "./pack.mjs";
import { sign } from "./signs.mjs";

const [, , SHAPES] = process.argv;
if (!SHAPES) throw new Error("node packages/world/model/body/hall.mjs SHAPES");
const { kinds } = await import("../../src/town/body/kinds.ts");
const assets = new URL("../../assets/town/", import.meta.url).pathname;
const hall = JSON.parse(readFileSync(`${SHAPES}/hall.json`, "utf8"));
const raw = readFileSync(`${SHAPES}/hall.bin`);
const pack = new Pack();

for (const { name, n, t, at, paints } of hall.groups) {
  const take = (k, many, Kind) => new Kind(Uint8Array.from(raw.subarray(at[k], at[k] + many * 4)).buffer);
  const spots = take(0, n * 3, Float32Array);
  // The two ends reach into the walls beside them, so no light comes through where they meet.
  if (["end", "front"].includes(name))
    for (let i = 0; i < n; i++) if (Math.abs(spots[i * 3]) > hall.wall - 0.01) spots[i * 3] *= 1.02;
  let index = take(7, t * 3, Uint32Array);
  // The great vein goes on down behind the heart. Its end would hang there as a red tip under it.
  if (name === "heart") {
    const hangs = (i) => spots[i * 3] < -0.4 && spots[i * 3 + 1] < 4.6 && spots[i * 3 + 2] < -31.45;
    index = index.filter((_, i) => ![0, 1, 2].some((k) => hangs(index[i - (i % 3) + k])));
  }
  const numbers = paints.map((p) => kinds.indexOf(p));
  if (numbers.includes(-1)) throw new Error(`There is no paint for ${paints}`);
  pack.group(name).lit({
    at: spots,
    normal: take(1, n * 3, Float32Array),
    tint: take(2, n * 3, Float32Array),
    line: take(3, n, Float32Array),
    shine: take(4, n, Float32Array),
    paint: take(5, n, Uint32Array).map((p) => numbers[p]),
    tag: take(6, n, Uint32Array),
    index,
  });
}

// What one sees in the white cell: a nucleus of three lobes, and grains. Its skin is made in the app.
{
  const s = pack.group("white");
  const lobes = [
    [-0.42, 0.18, 0.1, 0.52],
    [0.16, 0.44, 0, 0.46],
    [0.46, -0.12, 0.12, 0.5],
  ];
  const violet = { tint: "#9a63d4", shine: 0.2 };
  for (const [x, y, z, r] of lobes) s.add(ball(x, y, z, r, r * 0.92, r, 14), violet, 0.006);
  for (const [a, b] of [
    [0, 1],
    [1, 2],
  ]) {
    const [p, q] = [lobes[a].slice(0, 3), lobes[b].slice(0, 3)];
    s.add(tube([p, p.map((v, i) => (v + q[i]) / 2 + 0.03), q], 0.2, 5, 8), violet, 0.004);
  }
  for (let i = 0; i < 34; i++) {
    const h = 1 - (i + 0.5) / 17;
    const w = Math.sqrt(1 - h * h) * 1.05;
    s.add(
      ball(Math.cos(i * 2.4) * w, h * 1.02, Math.sin(i * 2.4) * w, 0.07, 0.07, 0.07, 5),
      { tint: i % 3 ? "#f0bdef" : "#ffd79a", light: 0.9 },
      0,
    );
  }
}

// ---- where one walks. Between the columns there is room to come near to what stands in the niches.
const { wall, front, bay, bays, spring } = hall;
const back = front - bay * bays;
const walk = {
  room: [-wall + 0.25, wall - 0.25, back + 0.35, front - 0.45],
  posts: [],
  boxes: [],
  solids: [],
  raised: [],
  arches: [],
};
for (const e of [-1, 1])
  for (let k = 1; k < bays; k++) {
    const at = [e * (wall - 0.72), front - k * bay, 0];
    walk.boxes.push([...at, 0.91, 0.91]);
    walk.solids.push([...at, 0.66, 0.66, 0, spring]);
  }
const tall = [13, 5.2, 7, 6, 8];
hall.stands.forEach(([x, z, r], i) => {
  walk.posts.push([x, z, r]);
  walk.solids.push([x, z, 0, r * 0.8, r * 0.8, 0, tall[i]]);
});
for (const [x, , z] of hall.fires) {
  walk.posts.push([x, z, 0.5]);
  // The camera goes round them, so that no fire stands before whoever walks there.
  walk.solids.push([x, z, 0, 0.28, 0.28, 0, 2.3]);
}

// ---- the light on the floor, as a small picture that lies on all of it
const [W, H, ...floor] = hall.floor;
const light = new Float32Array(Uint8Array.from(readFileSync(`${SHAPES}/light.bin`)).buffer);
pack.more.light = Uint8Array.from(light, (v) =>
  Math.round(Math.sqrt(Math.min(1, Math.max(0, v) / 2.5)) * 255),
);
const said = JSON.parse(readFileSync(`${SHAPES}/plate.json`, "utf8"));
pack.more.bones = Uint8Array.from(readFileSync(`${SHAPES}/plate-bones.bin`));
const { plate, heart, helix, window: round, fires, cell } = hall;
pack.write(`${assets}body/things.bin`, {
  floor: { wide: W, deep: H, area: floor },
  square: { at: plate.slice(0, 2), r: plate[2] / 2 },
  heart,
  helix,
  window: round,
  fires,
  cell,
  plate: said,
});

// The place itself. The ring is that of the geometry, and the sky and the paving are those of the forge.
const from = open(`${assets}geometry/place.bin`);
const home = from.place.gates.find((g) => g.to === "square");
const GATE = { to: "biology", x: 0, z: front - 1.5, turn: Math.PI };
const moved = ([x, z, ...rest]) => [x - home.x + GATE.x, z - home.z + GATE.z, ...rest];
const ringOf = from.parts.find((p) => p.name === "gate");
const place = {
  boxes: {},
  cards: [],
  numbers: [],
  cables: [],
  lamps: [],
  lights: [],
  mood: {
    day: true,
    mist: [0.3, 0.22, 0.27],
    shade: [0.92, 0.86, 0.9],
    dark: [0.7, 0.62, 0.7],
    warm: [1.1, 1, 0.86],
    top: [0.2, 0.22, 0.44],
    tall: 84,
    turn: 0.08,
    sun: {
      cast: true,
      dir: [15, 15.5, -7],
      middle: [0, 0, (front + back) / 2],
      wide: 27,
      colour: [1.24, 1.02, 0.8],
      shade: [0.88, 0.8, 0.84],
    },
  },
  start: [0, 3.4, 0],
  walk,
  // Body paints the floor by itself (paint.ts): its light was worked out with that of everything else.
  floor: { paint: "vec3 c=vec3(.3);", map: "paving", table: "plate", dry: true, side: 90 },
  gates: [{ ...GATE, stops: { boxes: home.stops.boxes.map(moved), solids: home.stops.solids.map(moved) } }],
  hole: from.place.hole,
};
const spot = [GATE.x, 0, GATE.z, GATE.turn];
const parts = [{ ...ringOf, spots: [spot] }, sign("biology", "planks", ringOf, spot)];
console.log(
  `place.bin: ${Math.round(save(`${assets}body/place.bin`, { place, parts, rest: {} }) / 1000)} KB`,
);
