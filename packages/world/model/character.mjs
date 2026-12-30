// Makes a character light enough for a phone: fewer triangles, same skeleton, same face, same pictures.
//
// Runs outside the project, so that the game doesn't carry its tools:
//   mkdir /tmp/light && cd /tmp/light && npm init -y
//   npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//   cp <here>/character.mjs . && node character.mjs full.glb decoder.glb
import { statSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to, want = "32000"] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(from);
await doc.transform(weld());

const triangles = (p) => p.getIndices().getCount() / 3;
const parts = doc
  .getRoot()
  .listMeshes()
  .flatMap((m) => m.listPrimitives().map((p) => ({ name: m.getName(), p, had: triangles(p) })));
const count = (some) => some.reduce((n, { p }) => n + triangles(p), 0);
const before = count(parts);
// The eyes, the glasses and the lines of the face are small, and stay as they are.
const face = parts.filter(({ name, had }) => /^(eye|ink|lens)/.test(name) && had < 1000);
const rest = parts.filter((x) => !face.includes(x));
const share = (Number(want) - count(face)) / count(rest);
for (const { name, p } of rest)
  simplifyPrimitive(p, {
    simplifier: MeshoptSimplifier,
    // The skin has the face and the fingers.
    ratio: Math.min(1, name.startsWith("skin") ? share * 1.6 : share),
    error: 0.02,
    lockBorder: false,
  });
await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(to, doc);
console.log(`${before} triangles, now ${count(parts)}. ${Math.round(statSync(to).size / 1000)} KB`);
