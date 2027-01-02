import {
  BufferAttribute,
  type BufferGeometry,
  Matrix3,
  Matrix4,
  type ShaderMaterial,
  Skeleton,
  SkinnedMesh,
  Vector3,
} from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";

/** How much closer to the camera each layer of paint lies, such as an eyebrow on the skin, in metres. */
const LAYER = 0.0013;

/** The joints that all of these parts hang on, and how each part's points come to one and the same measure. */
function joined(parts: readonly SkinnedMesh[]) {
  const inverse = new Map<object, { bone: Skeleton["bones"][number]; to: Matrix4 }>();
  const ways = new Map<SkinnedMesh, Matrix4>();
  const left = new Set(parts);
  const take = (m: SkinnedMesh, way: Matrix4) => {
    left.delete(m);
    ways.set(m, way);
    const back = way.clone().invert();
    m.skeleton.bones.forEach((bone, i) => {
      if (inverse.has(bone)) return;
      inverse.set(bone, { bone, to: (m.skeleton.boneInverses[i] as Matrix4).clone().multiply(back) });
    });
  };
  const [first] = parts;
  if (first) take(first, new Matrix4());
  // Each part is measured against a joint that it shares with those before it.
  for (let more = true; more; ) {
    more = false;
    for (const m of left) {
      const i = m.skeleton.bones.findIndex((b) => inverse.has(b));
      if (i < 0) continue;
      const to = (inverse.get(m.skeleton.bones[i] as object) as { to: Matrix4 }).to;
      take(
        m,
        to
          .clone()
          .invert()
          .multiply(m.skeleton.boneInverses[i] as Matrix4),
      );
      more = true;
    }
  }
  return { ways, bones: [...inverse.values()] };
}

/** The points of a part among those of others. `own`: what its material said about all of it, now said at each point. */
function plain(
  m: SkinnedMesh,
  way: Matrix4,
  bones: readonly { bone: object }[],
  own: { name: string; value: readonly [number, number] },
  keeps: readonly string[],
): BufferGeometry {
  const from = m.geometry;
  const g = from.clone();
  g.morphAttributes = {};
  for (const name of Object.keys(g.attributes)) if (!keeps.includes(name)) g.deleteAttribute(name);
  const n = from.getAttribute("position").count;
  const turn = new Matrix3().getNormalMatrix(way);
  const v = new Vector3();
  const put = (name: string, move: (v: Vector3) => Vector3, source = name) => {
    const was = from.getAttribute(source);
    const now = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) move(v.fromBufferAttribute(was, i)).toArray(now, i * 3);
    g.setAttribute(name, new BufferAttribute(now, 3));
  };
  put("position", (p) => p.applyMatrix4(way));
  // A drawn face is lit like a ball and not as it is shaped. Its line still goes by its shape.
  const light = keeps.includes("lit") && from.hasAttribute("lit") ? "lit" : "normal";
  put("normal", (p) => p.applyMatrix3(turn).normalize(), light);
  g.deleteAttribute("lit");
  const at = m.skeleton.bones.map((b) => bones.findIndex((x) => x.bone === b));
  const index = from.getAttribute("skinIndex");
  const which = new Uint8Array(n * 4);
  const weight = from.getAttribute("skinWeight");
  const much = new Float32Array(n * 4);
  for (let i = 0; i < n; i++)
    for (let k = 0; k < 4; k++) {
      which[i * 4 + k] = at[index.getComponent(i, k)] ?? 0;
      much[i * 4 + k] = weight.getComponent(i, k);
    }
  g.setAttribute("skinIndex", new BufferAttribute(which, 4));
  g.setAttribute("skinWeight", new BufferAttribute(much, 4));
  const said = new Float32Array(n * 2);
  for (let i = 0; i < n; i++) said.set(own.value, i * 2);
  g.setAttribute(own.name, new BufferAttribute(said, 2));
  if (keeps.includes("paint")) {
    const was = from.getAttribute("paint");
    const now = new Float32Array(n * 4);
    for (let i = 0; i < n; i++)
      for (let k = 0; k < 4; k++) now[i * 4 + k] = was.itemSize > k ? was.getComponent(i, k) : 1;
    g.setAttribute("paint", new BufferAttribute(now, 4));
  }
  return g;
}

/**
 * A body comes in some twenty parts, and a phone draws each of them by itself. Where some bodies are in one picture, the
 * parts that are painted alike become one. It looks the same, and a part that changes with the face stays as it is.
 */
export function gather(meshes: readonly SkinnedMesh[]): SkinnedMesh[] {
  const alike = new Map<string, SkinnedMesh[]>();
  for (const m of meshes) {
    const { uniforms: u, transparent, side, stencilWrite } = m.material as ShaderMaterial;
    const moves = Object.keys(m.geometry.morphAttributes).length > 0;
    if (!m.visible || stencilWrite || moves || u.isEye?.value || u.isLens?.value) continue;
    const map = u.map?.value as { uuid: string } | null | undefined;
    const kind = u.wide ? `line ${u.out_?.value}` : `fill ${map?.uuid ?? ""}`;
    const key = `${kind} ${transparent} ${side}`;
    alike.set(key, [...(alike.get(key) ?? []), m]);
  }
  const gone = new Set<SkinnedMesh>();
  const made: SkinnedMesh[] = [];
  for (const all of alike.values()) {
    const { ways, bones } = joined(all);
    const parts = all.filter((m) => ways.has(m)).sort((a, b) => a.renderOrder - b.renderOrder);
    const [first] = parts;
    if (!first || parts.length < 2 || bones.length > 255) continue;
    const old = first.material as ShaderMaterial;
    const line = !!old.uniforms.wide;
    const keeps = line ? ["paint"] : old.uniforms.map?.value ? ["paint", "lit", "uv"] : ["paint", "lit"];
    const geometry = mergeGeometries(
      parts.map((m) => {
        const { uniforms: u } = m.material as ShaderMaterial;
        const value = line
          ? ([u.wide?.value, u.deep?.value] as const)
          : ([u.flat_?.value, u.behind?.value - m.renderOrder * LAYER] as const);
        return plain(m, ways.get(m) as Matrix4, bones, { name: "part", value }, keeps);
      }),
    );
    const material = old.clone();
    // What changes while it lives is still shared with the other parts.
    for (const [name, u] of Object.entries(old.uniforms)) material.uniforms[name] = u;
    material.defines = { ...old.defines, PARTS: 1 };
    delete material.defines.LIT;
    material.polygonOffset = false;
    const one = new SkinnedMesh(geometry, material);
    one.name = line ? "lines" : "parts";
    one.renderOrder = line || !old.transparent ? 0 : 3;
    one.frustumCulled = false;
    first.parent?.add(one);
    one.bind(
      new Skeleton(
        bones.map((b) => b.bone),
        bones.map((b) => b.to),
      ),
      new Matrix4(),
    );
    for (const m of parts) gone.add(m);
    made.push(one);
  }
  for (const m of gone) m.removeFromParent();
  return [...meshes.filter((m) => !gone.has(m)), ...made];
}
