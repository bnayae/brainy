// node far.mjs in.glb out.glb [share of triangles] [error]
// for somebody who lives in a place and isn't played as: one sees them from a few steps away, so the clothes, the hair and
// the outline get fewer triangles. the face, the eyes and the ink keep all of theirs. same bones, pictures and names
import fs from "node:fs";
import { NodeIO } from "@gltf-transform/core";
import { ALL_EXTENSIONS } from "@gltf-transform/extensions";
import { meshopt, simplifyPrimitive, weldPrimitive } from "@gltf-transform/functions";
import { MeshoptDecoder, MeshoptEncoder, MeshoptSimplifier } from "meshoptimizer";

const [a, b, ratio = ".5", error = ".004"] = process.argv.slice(2);
const KEEP = /skin|eye|ink|lens|lash/;
await Promise.all([MeshoptEncoder.ready, MeshoptDecoder.ready, MeshoptSimplifier.ready]);
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ "meshopt.encoder": MeshoptEncoder, "meshopt.decoder": MeshoptDecoder });
const d = await io.read(a);
for (const mesh of d.getRoot().listMeshes())
  for (const p of mesh.listPrimitives()) {
    const was = p.getIndices().getCount() / 3;
    if (!KEEP.test(mesh.getName())) {
      weldPrimitive(p);
      simplifyPrimitive(p, {
        simplifier: MeshoptSimplifier,
        ratio: +ratio,
        error: +error,
        lockBorder: false,
      });
    }
    console.log(mesh.getName(), was, "→", p.getIndices().getCount() / 3);
  }
await d.transform(meshopt({ encoder: MeshoptEncoder, level: "medium" }));
await io.write(b, d);
console.log(fs.statSync(a).size, "→", fs.statSync(b).size, "bytes");
