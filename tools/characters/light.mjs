// node light.mjs in.glb out.glb [share of triangles] [error] [largest picture]
// makes a light copy of a finished glTF character: fewer triangles, packed numbers, webp pictures. same bones, clips and face shapes
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS, EXTTextureWebP } from "@gltf-transform/extensions";
import { dedup, meshopt, prune, resample, simplify, weld } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [a, b, ratio = ".6", err = ".003", size = "1024"] = process.argv.slice(2);
const T = `${os.tmpdir()}/texture-${process.pid}`;
await MeshoptEncoder.ready;
await MeshoptDecoder.ready;
await MeshoptSimplifier.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const d = await io.read(a);
d.createExtension(EXTTextureWebP).setRequired(true);
for (const t of d.getRoot().listTextures()) {
  fs.writeFileSync(`${T}.png`, t.getImage());
  execFileSync(process.env.PYTHON ?? "python3", [
    "-c",
    `from PIL import Image
i=Image.open('${T}.png');s=${size}
if max(i.size)>s: i=i.resize((round(i.width*s/max(i.size)),round(i.height*s/max(i.size))),1)
i.save('${T}.webp',quality=92,method=6)`,
  ]);
  t.setImage(fs.readFileSync(`${T}.webp`)).setMimeType("image/webp");
}
await d.transform(
  weld(),
  simplify({ simplifier: MeshoptSimplifier, ratio: +ratio, error: +err, lockBorder: false }),
  resample(),
  dedup(),
  prune(),
  meshopt({ encoder: MeshoptEncoder, level: "medium" }),
);
await io.write(b, d);
let n = 0;
for (const m of d.getRoot().listMeshes())
  for (const p of m.listPrimitives()) n += p.getIndices().getCount() / 3;
console.log(
  b,
  (fs.statSync(b).size / 1e6).toFixed(2),
  "MB",
  n,
  "triangles",
  d
    .getRoot()
    .listAnimations()
    .map((x) => x.getName())
    .join(),
  d.getRoot().listSkins()[0].listJoints().length,
);
