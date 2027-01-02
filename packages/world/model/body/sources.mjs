// Takes the shapes of the body out of the packages that bring them, for anatomy.py (see ../README.md).
//
//   node packages/world/model/body/sources.mjs PACKAGE OUT
//
// PACKAGE: abussola-med-models 1.2.0 from npm, unpacked. Its shapes come from BodyParts3D, (c) The Database Center for Life
// Science, CC BY 4.0. OUT gets NAME.json with what every shape is, and NAME.bin with its points and triangles.
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { Vector3 } from "three";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";

const [, , PACKAGE, OUT] = process.argv;
if (!PACKAGE || !OUT) throw new Error("node packages/world/model/body/sources.mjs PACKAGE OUT");
globalThis.self = globalThis;
await MeshoptDecoder.ready;
mkdirSync(OUT, { recursive: true });

const meshes = async (file) => {
  const raw = readFileSync(`${PACKAGE}/detail/${file}`);
  const whole = raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length);
  const { scene } = await new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parseAsync(whole, "");
  const all = [];
  scene.traverse((o) => o.isMesh && all.push(o));
  return all;
};
const catalog = (file) =>
  new Map(JSON.parse(readFileSync(`${PACKAGE}/detail/${file}`, "utf8")).map((c) => [c.key, c]));
/** The points of a mesh where it stands, and its triangles. */
const flat = (mesh) => {
  mesh.updateWorldMatrix(true, false);
  const at = mesh.geometry.getAttribute("position");
  const points = new Float32Array(at.count * 3);
  const v = new Vector3();
  for (let i = 0; i < at.count; i++)
    v.fromBufferAttribute(at, i)
      .applyMatrix4(mesh.matrixWorld)
      .toArray(points, i * 3);
  return { points, index: Uint32Array.from(mesh.geometry.index.array) };
};
const save = (name, shapes) => {
  const head = [];
  const all = [];
  let at = 0;
  for (const { points, index, key, label, group } of shapes) {
    const [p, i] = [points, index].map((a) => Buffer.from(a.buffer, a.byteOffset, a.byteLength));
    head.push({ key, label, group, n: points.length / 3, t: index.length / 3, po: at, io: at + p.length });
    all.push(p, i);
    at += p.length + i.length;
  }
  writeFileSync(`${OUT}/${name}.json`, JSON.stringify(head));
  writeFileSync(`${OUT}/${name}.bin`, Buffer.concat(all));
  console.log(name, head.length, "shapes");
};

{
  const names = catalog("skeleton-catalog.json");
  save(
    "bones",
    (await meshes("skeleton-male.glb")).map((m) => {
      const key = m.name || m.parent.name;
      const { label, group } = names.get(key) ?? {};
      return { ...flat(m), key, label, group };
    }),
  );
}
// These two come as one mesh each, and every point says to which part it belongs.
for (const [name, wanted] of [
  ["organs", (e) => /^(brain|heart)/.test(e.group) || e.kind === "brain"],
  ["vessels", () => true],
]) {
  const [mesh] = await meshes(`${name}-male.glb`);
  const names = catalog(`${name}-catalog.json`);
  const keys = mesh.userData.parts ?? mesh.parent.userData.parts;
  const of = mesh.geometry.getAttribute("_part") ?? mesh.geometry.getAttribute("_PART");
  const { points, index } = flat(mesh);
  const parts = new Map();
  for (let t = 0; t < index.length; t += 3) {
    const k = of.getX(index[t]);
    if (!parts.has(k)) parts.set(k, []);
    parts.get(k).push(index[t], index[t + 1], index[t + 2]);
  }
  const shapes = [];
  for (const [k, list] of parts) {
    const e = names.get(keys[k]) ?? {};
    if (!wanted(e)) continue;
    const now = new Map();
    const own = [];
    const mine = list.map((v) => {
      if (!now.has(v)) {
        now.set(v, now.size);
        own.push(...points.subarray(v * 3, v * 3 + 3));
      }
      return now.get(v);
    });
    shapes.push({
      points: Float32Array.from(own),
      index: Uint32Array.from(mine),
      key: keys[k],
      label: e.label,
      group: e.group,
    });
  }
  save(name, shapes);
}
