// Gives the plates of the giant and his arm fewer triangles for whoever stands at the bench, twenty-five metres away: on the
// same points, so their painting and their light stay. It is written beside what is there (town/data.ts, `thin`), and
// forge/heap.ts takes it from afar. tight.py comes after it.
//
//   node packages/world/model/forge-far.mjs
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";
import { open, save } from "./place-file.mjs";

/** How much of a plate is left, and how far its surface may move, next to its size: two or three dots of a phone from there. */
const LEFT = 0.38;
const OFF = 0.03;
const file = new URL("../assets/town/forge/place.bin", import.meta.url).pathname;
await MeshoptSimplifier.ready;
const place = open(file);
for (const p of place.parts) {
  if (p.sheet !== "talos" || !p.live) continue;
  const real = (v, [low, step]) =>
    Float32Array.from(v, (a, k) => low[k % low.length] + a * step[k % low.length]);
  const [less, off] = MeshoptSimplifier.simplifyWithAttributes(
    Uint32Array.from(p.own.I),
    real(p.own.P, p.at),
    3,
    real(p.own.U, p.on),
    2,
    [1, 1],
    null,
    Math.ceil((p.own.I.length / 3) * LEFT) * 3,
    OFF,
    ["Permissive"],
  );
  p.own.T = p.own.I.constructor.from(less);
  console.log(p.name, p.own.I.length / 3, "→", less.length / 3, "off by", off.toFixed(4));
}
console.log(save(file, place), "bytes");
