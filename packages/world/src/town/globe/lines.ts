import * as T from "three";
import { place, R } from "./ball";
import type { Line } from "./earth";

/** One tile of the globe, in degrees: what is on the other side isn't drawn. */
const TILE = 45;
/** From here the painted map is too coarse, and the lines take over, in pixels of the page for a degree. */
const FROM = [3.6, 6] as const;
/** How long a dash and its gap are, in pixels of the page. */
const DASH = 9;

const vertexShader = `attribute vec3 a,b;attribute vec2 along;attribute float shore;uniform vec2 size;uniform float wide,dash;varying float across,d,s,w;
void main(){vec4 A=modelMatrix*vec4(a*${(R * 1.0012).toFixed(4)},1.),B=modelMatrix*vec4(b*${(R * 1.0012).toFixed(4)},1.);vec3 n=normalize(mat3(modelMatrix)*a);
 if(dot(n,normalize(cameraPosition-A.xyz))<.02){gl_Position=vec4(2.,2.,2.,1.);return;}
 vec4 p=projectionMatrix*viewMatrix*A,q=projectionMatrix*viewMatrix*B;vec2 u=p.xy/p.w*size,v=q.xy/q.w*size,t=v-u;float l=length(t);t=l>1e-4?t/l:vec2(1.,0.);
 s=shore;w=wide*mix(.95,1.25,s)+1.;across=position.y*w;d=mix(along.x,along.y,position.x)/dash;
 vec4 o=position.x<.5?p:q;o.xy+=(vec2(-t.y,t.x)*position.y*.5+t*(position.x-.5)*.3)*w*o.w*2./size;gl_Position=o;}`;
const fragmentShader = `varying float across,d,s,w;uniform float much,dashed;void main(){float e=clamp((w-abs(across))*.5,0.,1.);
 if(dashed>.5)e*=smoothstep(.0,.12,fract(d))*smoothstep(.62,.5,fract(d));
 gl_FragColor=vec4(mix(vec3(.19,.15,.20),vec3(.13,.12,.19),s),e*much*mix(.78,.9,s));}`;

/**
 * The shores and borders, as sharp as the screen is, over the painted map: near by the map alone would be a blur. A
 * disputed border is dashed, from near and from far.
 */
export class Lines {
  readonly group = new T.Group();
  readonly #tiles: { mesh: T.Mesh; middle: T.Vector3 }[] = [];
  readonly #quad = new T.BufferGeometry();
  readonly #shared = {
    size: { value: new T.Vector2(1, 1) },
    wide: { value: 1 },
    dash: { value: 1 },
  };
  readonly #solid: T.ShaderMaterial;
  readonly #dashes: T.ShaderMaterial;

  constructor(lines: readonly Line[]) {
    this.#quad.setAttribute(
      "position",
      new T.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, -1, 0, 1, 1, 0, 0, 1, 0], 3),
    );
    const paint = (dashed: number) =>
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        uniforms: { ...this.#shared, much: { value: dashed }, dashed: { value: dashed } },
        vertexShader,
        fragmentShader,
      });
    this.#solid = paint(0);
    this.#dashes = paint(1);
    const tiles = new Map<string, number[]>();
    const dashes: number[] = [];
    for (const { kind, points } of lines) {
      if (kind === "bare") continue;
      let gone = 0;
      for (let i = 1; i < points.length; i++) {
        const [p, q] = [points[i - 1], points[i]];
        if (!p || !q) continue;
        const [a, b] = [place(p), place(q)];
        const long = a.angleTo(b) * T.MathUtils.RAD2DEG;
        const lon = (((Math.floor(p[0] / TILE) * TILE) % 360) + 360) % 360;
        const key = `${lon},${Math.min(3, Math.floor((p[1] + 90) / TILE))}`;
        let to = dashes;
        if (kind !== "dashed") {
          to = tiles.get(key) ?? [];
          tiles.set(key, to);
        }
        to.push(a.x, a.y, a.z, b.x, b.y, b.z, gone, gone + long, kind === "shore" ? 1 : 0);
        gone += long;
      }
    }
    this.group.add(this.#mesh(dashes, this.#dashes));
    for (const [key, all] of tiles) {
      const [lon = 0, lat = 0] = key.split(",").map(Number);
      const middle = place([lon + TILE / 2, (lat + 0.5) * TILE - 90]);
      const over = new T.Box3();
      for (let i = 0; i < all.length; i += 9)
        over.expandByPoint(new T.Vector3(all[i], all[i + 1], all[i + 2]).multiplyScalar(R));
      const mesh = this.#mesh(all, this.#solid, over.getBoundingSphere(new T.Sphere()));
      mesh.visible = false;
      this.#tiles.push({ mesh, middle });
      this.group.add(mesh);
    }
  }
  /** `over`: a ball around all of it. Outside the picture it isn't drawn. */
  #mesh(all: number[], paint: T.ShaderMaterial, over?: T.Sphere): T.Mesh {
    const g = new T.InstancedBufferGeometry();
    g.setAttribute("position", this.#quad.getAttribute("position"));
    const buffer = new T.InstancedInterleavedBuffer(new Float32Array(all), 9);
    g.setAttribute("a", new T.InterleavedBufferAttribute(buffer, 3, 0));
    g.setAttribute("b", new T.InterleavedBufferAttribute(buffer, 3, 3));
    g.setAttribute("along", new T.InterleavedBufferAttribute(buffer, 2, 6));
    g.setAttribute("shore", new T.InterleavedBufferAttribute(buffer, 1, 8));
    g.instanceCount = all.length / 9;
    const mesh = new T.Mesh(g, paint);
    mesh.frustumCulled = !!over;
    if (over) g.boundingSphere = over;
    mesh.renderOrder = 1;
    return mesh;
  }
  /** `scale`: pixels of the page for a degree. `out`: from the middle of the turned globe to the eye, `edge` how far one sees from there, in radians. */
  step(scale: number, size: [w: number, h: number], pixels: number, out: T.Vector3, edge: number) {
    const much = T.MathUtils.smoothstep(scale, ...FROM);
    const { size: s, wide, dash } = this.#shared;
    s.value.set(size[0] * pixels, size[1] * pixels);
    wide.value = T.MathUtils.lerp(0.6, 1.25, T.MathUtils.smoothstep(scale, 4, 24)) * pixels;
    // In steps, so that the dashes stand still while one comes nearer.
    dash.value = 2 ** Math.round(Math.log2(DASH / scale));
    if (this.#solid.uniforms.much) this.#solid.uniforms.much.value = much;
    const far = edge + (TILE * 0.75 * Math.PI) / 180;
    for (const { mesh, middle } of this.#tiles) mesh.visible = much > 0 && middle.angleTo(out) < far;
  }
  dispose() {
    for (const o of this.group.children) (o as T.Mesh).geometry.dispose();
    this.#quad.dispose();
    this.#solid.dispose();
    this.#dashes.dispose();
  }
}
