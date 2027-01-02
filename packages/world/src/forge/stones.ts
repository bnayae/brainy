import * as T from "three";
import { bytes } from "../street/load";
import { Pictures } from "../street/place/place";
import { shapeFrom } from "../town/shape";
import type { Point } from "./site";

/**
 * What tells where metal comes from: a green stone with copper in it, a brown one with tin in it, and an old jug of copper
 * that turned green where nobody touches it. Made by model/mine/mouth.py.
 */
const files = {
  shape: new URL("../../assets/town/forge/stones.bin", import.meta.url).href,
  paint: new URL("../../assets/town/forge/stones.avif", import.meta.url).href,
};
export type Stone = "malachite" | "tinstone" | "jug";
/** Where one of them is, how it is turned, and how large next to how it was made. */
export interface Lies {
  what: Stone;
  at: Point;
  turn?: number;
  size?: number;
}
const INK = 0.0035;

export class Stones {
  readonly group = new T.Group();
  readonly #shapes: Record<Stone, T.BufferGeometry>;
  readonly #paint: T.ShaderMaterial;
  readonly #ink: T.ShaderMaterial;
  readonly #shade: T.ShaderMaterial;
  readonly #round = new T.CircleGeometry(1, 28).rotateX(-Math.PI / 2);
  readonly #pictures: AbortController;
  readonly #picture: T.Texture;

  static async load(): Promise<Stones> {
    const all = new AbortController();
    const [file, paint] = await Promise.all([
      bytes(files.shape, undefined, all.signal),
      new Pictures(all.signal).get(files.paint, 1024, undefined, T.NoColorSpace),
    ]);
    return new Stones(file, paint, all);
  }
  constructor(file: ArrayBuffer, paint: T.Texture, all: AbortController) {
    this.#pictures = all;
    this.#picture = paint;
    this.#shapes = {
      malachite: shapeFrom(file, "malachite"),
      tinstone: shapeFrom(file, "tinstone"),
      jug: shapeFrom(file, "jug"),
    };
    const vertex = (out: number) =>
      `attribute float shade;varying vec3 N,V;varying vec2 q;varying float M;void main(){N=normalize(mat3(modelMatrix)*normal);q=vec2(uv.x,1.-uv.y);M=shade;vec4 w=modelMatrix*vec4(position,1.);V=cameraPosition-w.xyz;w.xyz+=N*${out.toFixed(4)}*clamp(length(V)*.45,.7,2.6);gl_Position=projectionMatrix*viewMatrix*w;}`;
    this.#paint = new T.ShaderMaterial({
      uniforms: { paint: { value: paint } },
      vertexShader: vertex(0),
      side: T.DoubleSide,
      // The fire stands behind them to the left, and the lamps of the bench before them.
      fragmentShader: `varying vec3 N,V;varying vec2 q;varying float M;uniform sampler2D paint;
void main(){vec3 c=texture2D(paint,q).rgb;c*=c;vec3 n=normalize(N),v=normalize(V);if(!gl_FrontFacing)n=-n;vec3 key=normalize(vec3(-.35,.80,.50));
 float d=dot(n,key),two=.45*smoothstep(-.25,.15,d)+.55*smoothstep(.30,.46,d);
 vec3 o=c*mix(vec3(.50,.43,.72),vec3(1.70,1.46,1.14),two);
 vec3 h=reflect(-v,n);float s=max(0.,dot(h,key));o+=vec3(1.,.90,.72)*(pow(s,38.)*(.22+1.1*M)+pow(s,7.)*.10*M);
 o+=vec3(1.,.42,.14)*pow(1.-max(0.,dot(n,v)),2.6)*.42*smoothstep(-.1,.7,-n.x-.4*n.z);
 gl_FragColor=vec4(pow(o/(1.+.18*o),vec3(.4545)),1.);}`,
    });
    this.#ink = new T.ShaderMaterial({
      vertexShader: vertex(INK),
      side: T.BackSide,
      fragmentShader: "void main(){gl_FragColor=vec4(.114,.063,.102,1.);}",
    });
    this.#shade = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      vertexShader:
        "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
      fragmentShader:
        "varying vec2 q;void main(){gl_FragColor=vec4(.05,.025,.07,.62*smoothstep(1.,.25,length(q)));}",
    });
  }
  /** Lays them out, instead of what lay there. Those that fly have no shadow under them. */
  lay(all: readonly (Lies & { flies?: boolean })[]) {
    this.group.clear();
    for (const { what, at, turn = 0, size = 1, flies } of all) {
      const it = new T.Mesh(this.#shapes[what], this.#paint);
      it.add(new T.Mesh(this.#shapes[what], this.#ink));
      it.position.set(...at);
      if (what === "malachite") it.position.y += 0.068 * size;
      it.rotation.y = turn;
      it.scale.setScalar(size);
      this.group.add(it);
      if (flies) continue;
      const shade = new T.Mesh(this.#round, this.#shade);
      const wide = { malachite: 0.3, tinstone: 0.24, jug: 0.2 }[what] * size;
      shade.position.set(at[0] + 0.02 * size, at[1] + 0.008, at[2]);
      shade.scale.set(wide, 1, wide * 0.8);
      shade.renderOrder = 1;
      this.group.add(shade);
    }
  }
  dispose() {
    this.#pictures.abort();
    for (const g of Object.values(this.#shapes)) g.dispose();
    this.#round.dispose();
    this.#picture.dispose();
    for (const m of [this.#paint, this.#ink, this.#shade]) m.dispose();
  }
}
