// A shape with fewer triangles, for bay.py: it reads {xyz, uv, index} from its input and writes the triangles that stay.
// The gate is seen from four metres at the nearest, and there nobody counts its carvings.
import { MeshoptSimplifier } from "three/examples/jsm/libs/meshopt_simplifier.module.js";

const [much = "0.35"] = process.argv.slice(2);
let text = "";
for await (const part of process.stdin) text += part;
const { xyz, uv, index } = JSON.parse(text);
await MeshoptSimplifier.ready;
const [less, off] = MeshoptSimplifier.simplifyWithAttributes(
  Uint32Array.from(index),
  Float32Array.from(xyz),
  3,
  Float32Array.from(uv),
  2,
  [0.6, 0.6],
  null,
  Math.round((index.length * Number(much)) / 3) * 3,
  0.02,
  [],
);
console.error(`${index.length / 3} triangles, now ${less.length / 3}, off by ${(off * 100).toFixed(2)}%`);
console.log(JSON.stringify([...less]));
