import {
  BackSide,
  type BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Group,
  InstancedBufferAttribute,
  InstancedMesh,
  type Material,
  Matrix4,
  type Quaternion,
  ShaderMaterial,
  Vector3,
} from "three";
import { shade } from "./shade";

/** Many equal things, with the black line of a comic around each. */
export class Solids {
  readonly group = new Group();
  #body: InstancedMesh;
  #line: InstancedMesh;
  #tint: Float32Array;
  #a: InstancedBufferAttribute;
  readonly n: number;
  constructor(
    geo: BufferGeometry,
    n: number,
    inked: boolean,
    color: string,
    o: { line?: number; edges?: boolean } = {},
  ) {
    this.n = n;
    this.#tint = new Float32Array(n * 4).fill(1);
    this.#a = new InstancedBufferAttribute(this.#tint, 4);
    this.#a.setUsage(DynamicDrawUsage);
    const g = geo.clone();
    g.setAttribute("tint", this.#a);
    const u = { color: { value: new Color(color) }, inked: { value: inked ? 1 : 0 } };
    this.#body = new InstancedMesh(
      g,
      new ShaderMaterial({
        uniforms: u,
        side: DoubleSide,
        vertexShader: `attribute vec4 tint;varying vec3 vN,vV;varying vec4 vT;varying vec2 vU;void main(){vT=tint;vU=uv;vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vN=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normal);vV=normalize(cameraPosition-w.xyz);gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform vec3 color;uniform float inked;varying vec3 vN,vV;varying vec4 vT;varying vec2 vU;${shade}
void main(){vec3 n=normalize(vN);if(!gl_FrontFacing)n=-n;vec3 base=mix(color,vT.rgb,vT.a);vec3 c=toon(base,n,normalize(vV),inked,0.);
${o.edges ? "vec2 q=min(vU,1.-vU);float e=min(q.x,q.y);float w=fwidth(e);float line=1.-smoothstep(.04,.04+w,e);c=mix(c,inked>.5?vec3(.1):mix(base,vec3(1.),.62),line);" : ""}
gl_FragColor=vec4(c,1.);
#include <colorspace_fragment>
}`,
      }),
      n,
    );
    this.#line = new InstancedMesh(
      g,
      new ShaderMaterial({
        side: BackSide,
        uniforms: { ...u, wide: { value: o.line ?? 0.018 } },
        vertexShader: `uniform float wide;void main(){vec4 w=modelMatrix*instanceMatrix*vec4(position,1.);vec3 n=normalize(mat3(modelMatrix)*mat3(instanceMatrix)*normalize(position+normal*.4));float d=distance(cameraPosition,w.xyz);w.xyz+=n*wide*clamp(d/9.,.5,2.2);gl_Position=projectionMatrix*viewMatrix*w;}`,
        fragmentShader: `uniform vec3 color;uniform float inked;void main(){gl_FragColor=vec4(inked>.5?vec3(.03):color*color*.12+vec3(.012,.008,.025),1.);
#include <colorspace_fragment>
}`,
      }),
      n,
    );
    for (const m of [this.#body, this.#line]) {
      m.instanceMatrix.setUsage(DynamicDrawUsage);
      m.frustumCulled = false;
      m.renderOrder = 5;
      this.group.add(m);
    }
    this.clear();
  }
  /** Nothing of it is seen, and nothing of it is drawn. */
  clear() {
    if (!this.group.visible) return;
    for (let i = 0; i < this.n; i++) this.hide(i);
    this.group.visible = false;
  }
  hide(i: number) {
    this.#body.setMatrixAt(i, NONE);
    this.#line.setMatrixAt(i, NONE);
    this.#dirty();
  }
  #dirty() {
    this.#body.instanceMatrix.needsUpdate = this.#line.instanceMatrix.needsUpdate = true;
  }
  /** Lays one of them. `tint` is a colour of its own, `much` of it from 0 to 1. */
  put(i: number, at: Vector3, q: Quaternion, size: number | Vector3, tint?: Color, much = 1) {
    if (i >= this.n) return;
    this.group.visible = true;
    const s = typeof size === "number" ? S.setScalar(size) : size;
    if (Math.abs(s.x) < 0.002) return this.hide(i);
    M.compose(at, q, s);
    this.#body.setMatrixAt(i, M);
    this.#line.setMatrixAt(i, M);
    if (tint) {
      tint.toArray(this.#tint, i * 4);
      this.#tint[i * 4 + 3] = much;
    } else this.#tint[i * 4 + 3] = 0;
    this.#a.needsUpdate = true;
    this.#dirty();
  }
  dispose() {
    this.#body.geometry.dispose();
    for (const m of [this.#body, this.#line]) {
      (m.material as Material).dispose();
      m.dispose();
    }
  }
}
const M = new Matrix4(),
  S = new Vector3(),
  NONE = new Matrix4().makeScale(0, 0, 0);
