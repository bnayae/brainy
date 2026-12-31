// Makes a character light enough for a phone: fewer triangles, same skeleton, same face, same pictures.
//
// Runs outside the project, so that the game doesn't carry its tools:
//   mkdir /tmp/light && cd /tmp/light && npm init -y
//   npm i @gltf-transform/core@4 @gltf-transform/extensions@4 @gltf-transform/functions@4 meshoptimizer
//   cp <here>/character.mjs . && node character.mjs full.glb decoder.glb
// With a third number, how many triangles to keep, and with "own-lines" after it, the black copies of the parts are left
// out: src/characters/paint.ts then draws the line from the part itself, so the two can never cut into each other.
// Then how many times finer than the rest the skin stays (3 for hands that are seen from near), and the hair (2 for thin
// locks): "15000 own-lines 3 2" is about 55,000 triangles drawn, with the line and the shadow.
import { statSync } from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, simplifyPrimitive, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [from, to, want = "32000", lines = "", skin = "1.6", hair = "1"] = process.argv.slice(2);
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const doc = await io.read(from);
await doc.transform(weld());

const size = (name) =>
  doc
    .getRoot()
    .listMeshes()
    .filter((m) => m.getName() === name)
    .flatMap((m) => m.listPrimitives())
    .reduce((n, p) => n + p.getIndices().getCount(), 0);
// The line of the hair is a black copy too, unless it was made as one simple hull around all of the locks.
const copied = Math.abs(size("hull-line") - size("hair")) < size("hair") * 0.1;
if (lines === "own-lines")
  for (const m of doc.getRoot().listMeshes())
    if (/^(cloth|toon|skin|metal)\d*-line$/.test(m.getName()) || (copied && m.getName() === "hull-line"))
      for (const p of m.listPrimitives()) p.dispose();
for (const n of doc.getRoot().listNodes()) if (n.getMesh()?.listPrimitives().length === 0) n.dispose();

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
    // The skin has the face and the fingers, and thin locks of hair fall apart, so they keep more than the rest.
    ratio: Math.min(1, share * (name.startsWith("skin") ? Number(skin) : name === "hair" ? Number(hair) : 1)),
    error: 0.02,
    lockBorder: false,
  });
await doc.transform(dedup(), prune(), meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(to, doc);
console.log(`${before} triangles, now ${count(parts)}. ${Math.round(statSync(to).size / 1000)} KB`);
