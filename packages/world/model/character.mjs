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

// A black copy around the thin frame of glasses would make it heavy and hide the eyes. The copy is a shell of its own.
const inPlace = (p) => {
  const node = doc
    .getRoot()
    .listNodes()
    .find((n) => n.getMesh()?.listPrimitives().includes(p));
  const at = p.getAttribute("POSITION");
  // In a light file the size of the numbers is kept with the bones. All of them agree on it while the body rests.
  const [bone] = node.getSkin().listJoints();
  const [m, b] = [bone.getWorldMatrix(), node.getSkin().getInverseBindMatrices().getElement(0, [])];
  const by = (a, [x, y, z]) => [0, 1, 2].map((k) => a[k] * x + a[4 + k] * y + a[8 + k] * z + a[12 + k]);
  return (i) => by(m, by(b, at.getElement(i, [])));
};
const box = (of, points) => {
  const b = [
    [9, 9, 9],
    [-9, -9, -9],
  ];
  for (const i of points)
    of(i).forEach((v, k) => {
      b[0][k] = Math.min(b[0][k], v);
      b[1][k] = Math.max(b[1][k], v);
    });
  return b;
};
const named = (name) =>
  doc
    .getRoot()
    .listMeshes()
    .filter((m) => m.getName().startsWith(name))
    .flatMap((m) => m.listPrimitives());
const lens = named("lens")[0];
if (lens) {
  const all = (p) => Array.from({ length: p.getAttribute("POSITION").getCount() }, (_, i) => i);
  const [low, high] = box(inPlace(lens), all(lens));
  // The arms of the glasses go back to the ears.
  low[2] -= 0.09;
  for (const p of [...named("hull-line")]) {
    const index = [...p.getIndices().getArray()];
    const root = all(p);
    const top = (i) => {
      while (root[i] !== i) i = root[i] = root[root[i]];
      return i;
    };
    for (let i = 0; i < index.length; i += 3) {
      root[top(index[i])] = top(index[i + 1]);
      root[top(index[i + 1])] = top(index[i + 2]);
    }
    const shells = new Map();
    for (const i of index) shells.set(top(i), [...(shells.get(top(i)) ?? []), i]);
    const around = new Set();
    for (const [k, points] of shells) {
      const [a, b] = box(inPlace(p), points);
      if ([0, 1, 2].every((j) => a[j] > low[j] - 0.035 && b[j] < high[j] + 0.035)) around.add(k);
    }
    const kept = index.filter((i) => !around.has(top(i)));
    console.log(
      `glasses: ${(index.length - kept.length) / 3} black triangles of ${index.length / 3} left out`,
    );
    p.getIndices().setArray(new Uint32Array(kept));
  }
}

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
