import * as T from "three";
import { bytes, unpack } from "../../street/load";
import { unmirrored } from "../reflected";
import type { Craft } from "./craft";
import { fruitOf, sheet } from "./cutouts";
import { Shared } from "./shared";
import { upto1 } from "./steps";
import { shell, trays } from "./van";

// The van of a stand as it was painted. The painting was made over a picture of this very place, so one knows from where it
// looks (model/stall/cam.py). It is cut into layers, and each of them lies on a simple surface where that thing is: from
// where one plays it is the painting itself, and when the camera moves there is depth in it.

interface File3D {
  /** A quarter of each point. */
  positions: Int16Array;
  uvs: Uint16Array;
  layers: Uint8Array;
  index: Uint16Array;
  names: readonly string[];
}
/** What each of them sells, and the colour of its van where the painting ends. */
const GOODS = {
  apples: new URL("../../../assets/town/times/stall-apples.avif", import.meta.url).href,
  berries: new URL("../../../assets/town/times/stall-berries.avif", import.meta.url).href,
  fruit: new URL("../../../assets/town/times/stall-fruit.avif", import.meta.url).href,
} as const;
const COLOURS: Record<Sells, string> = { apples: "#295341", berries: "#8c2329", fruit: "#28566e" };
/** What one sees in its trays from the side. */
const KIND = { apples: "apple", berries: "berry", fruit: "orange" } as const;
/** How much of the colour of the light on the ground is left out. */
const SOFT: Record<Sells, number> = { apples: 0, berries: 0.5, fruit: 0.5 };
export type Sells = keyof typeof GOODS;
export const stallFiles = {
  shape: new URL("../../../assets/town/times/stall.bin", import.meta.url).href,
  ground: new URL("../../../assets/town/times/stall-ground.avif", import.meta.url).href,
  ...GOODS,
};
const shapes = new Shared<{ shape: T.BufferGeometry; file: File3D }>(
  async () => {
    const file = unpack(await bytes(stallFiles.shape)) as unknown as File3D;
    const shape = new T.BufferGeometry();
    shape.setAttribute("place", new T.BufferAttribute(file.positions, 3, true));
    shape.setAttribute("position", new T.BufferAttribute(file.positions, 3, true));
    shape.setAttribute("uv", new T.BufferAttribute(file.uvs, 2, true));
    shape.setAttribute("layer", new T.BufferAttribute(file.layers, 1));
    shape.setIndex(new T.BufferAttribute(file.index, 1));
    return { shape, file };
  },
  ({ shape }) => shape.dispose(),
);
const painting = (of: Sells) =>
  new Shared<T.Texture>(
    () => sheet(GOODS[of]),
    (t) => t.dispose(),
  );
const paintings: Record<Sells, Shared<T.Texture>> = {
  apples: painting("apples"),
  berries: painting("berries"),
  fruit: painting("fruit"),
};
const grounds = new Shared<T.Texture>(
  () => sheet(stallFiles.ground),
  (t) => t.dispose(),
);
export const bringStall = (of: Sells) =>
  Promise.all([shapes.bring(), grounds.bring(), paintings[of].bring()]);

/**
 * What the stand does to the stones before it: the light of its bulbs on what is wet, and its shadow. Twice the street times
 * this is the painting (model/stall/ground.py). It lies on the ground as it was seen, so it is wider at the back.
 */
const LIGHT = {
  corners: [-3.8917, 0.012, -0.0815, 3.8917, 0.012, -0.0815, -2.512, 0.012, 7.2843, 2.512, 0.012, 7.2843],
  // How far each of them is from where it was seen: so it is straight on the way between them too.
  vertexShader: `attribute vec3 seen;varying vec3 u;void main(){u=seen;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
  fragmentShader: `uniform sampler2D map;uniform float lit,soft;varying vec3 u;
void main(){vec3 c=texture2D(map,u.xy/u.z).rgb;
// It was taken from the stones before the green van. On others its colour would be too strong, and only its light is right.
// And what is in the shade there is dark, but not blue.
float l=dot(c,vec3(.3,.55,.15)),b=max(c.b-max(c.r,c.g),0.)/max(c.b,.02);c=mix(c,vec3(l),max(soft,smoothstep(.05,.3,b)*.95));
// Without its bulbs only the shadow is left.
gl_FragColor=vec4(mix(min(c,vec3(.502)),c,lit),1.);}`,
} as const;
function light(craft: Craft, lit: { value: number }, soft: number) {
  const g = craft.own(new T.BufferGeometry());
  g.setAttribute("position", new T.Float32BufferAttribute(LIGHT.corners, 3));
  const [far, near] = [3.8917 / 2, 2.512 / 2];
  g.setAttribute(
    "seen",
    new T.Float32BufferAttribute([0, far, far, far, far, far, 0, 0, near, near, 0, near], 3),
  );
  g.setIndex([0, 2, 1, 1, 2, 3]);
  const paint = craft.own(
    new T.ShaderMaterial({
      vertexShader: LIGHT.vertexShader,
      fragmentShader: LIGHT.fragmentShader,
      uniforms: { map: { value: null }, lit, soft: { value: soft } },
      transparent: true,
      depthWrite: false,
      blending: T.CustomBlending,
      blendSrc: T.DstColorFactor,
      blendDst: T.SrcColorFactor,
    }),
  );
  const mesh = unmirrored(new T.Mesh(g, paint));
  mesh.visible = false;
  // It is a part of the ground: the circles lie on it.
  mesh.renderOrder = -1;
  craft.group.add(mesh);
  return { mesh, paint };
}

/**
 * From how far to the side one looks at it, in quarters of a circle. A painting has no sides of its own: where one would see
 * them it gives way to the van that is made in full (van.ts), which begins where the painting ends.
 */
export const ASIDE = `float aside(){vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz-vec3(0.,0.,.6);return abs(atan(c.x,c.z));}`;
const PAINT = {
  vertexShader: `attribute float layer;attribute vec3 place;varying vec2 u;varying float inside,seen;${ASIDE}
void main(){u=vec2(uv.x,1.-uv.y);inside=step(.5,layer)*(1.-step(1.5,layer));vec3 p=place*4.;seen=1.-smoothstep(.92,1.1,aside());
// The box and the sack on the ground turn with whoever goes round them.
if(layer>4.5){vec3 c=(inverse(modelMatrix)*vec4(cameraPosition,1.)).xyz;vec2 m=vec2(2.42,1.82);float a=atan(c.x-m.x,c.z-m.y);
a=sign(a)*max(0.,abs(a)-.55);p.xz=m+vec2((p.x-m.x)*cos(a),-(p.x-m.x)*sin(a));seen=1.;}
gl_Position=seen<.01?vec4(2.,2.,2.,1.):projectionMatrix*modelViewMatrix*vec4(p,1.);}`,
  fragmentShader: `uniform sampler2D map;uniform float lit;varying vec2 u;varying float inside,seen;
void main(){vec4 c=texture2D(map,u,-.5);if(c.a<.3)discard;
// Before its bulbs are on it is an evening in there as it is outside.
vec3 dark=c.rgb*mix(vec3(.86,.86,1.),vec3(.34,.33,.48),inside);gl_FragColor=vec4(mix(dark,c.rgb,lit),c.a*seen);}`,
};
/** From how near its bulbs come on, and how long that takes. */
const NEAR = 10.5;
const TAKES = 0.9;

export class Stall {
  lit = 0;
  /** The edge of what is open: how high, and how far to the front. */
  static readonly EDGE = [3.5, 1.34] as const;
  readonly #calm: boolean;
  readonly #light = { value: 0 };
  readonly #gives: (() => void)[] = [];
  #on = 0;
  #t = 0;
  /** `back`: so much further it stands from its box. */
  constructor(craft: Craft, calm: boolean, of: Sells, back = 0) {
    this.#calm = calm;
    const paint = craft.own(
      new T.ShaderMaterial({
        ...PAINT,
        uniforms: { map: { value: null }, lit: this.#light },
        transparent: true,
        depthWrite: true,
        side: T.DoubleSide,
      }),
    );
    let mesh: T.Mesh | null = null;
    let has = false;
    const shows = () => {
      if (mesh) mesh.visible = has;
    };
    this.#gives.push(
      shapes.use(({ shape }) => {
        mesh = new T.Mesh(shape, paint);
        mesh.frustumCulled = false;
        mesh.renderOrder = 2;
        mesh.position.z = -back;
        craft.group.add(mesh);
        shows();
      }),
      paintings[of].use((t) => {
        paint.uniforms.map = { value: t };
        has = true;
        shows();
      }),
    );
    const ground = light(craft, this.#light, SOFT[of]);
    ground.mesh.position.z = -back;
    this.#gives.push(
      grounds.use((t) => {
        ground.paint.uniforms.map = { value: t };
        ground.mesh.visible = true;
      }),
    );
    this.#gives.push(shell(craft, COLOURS[of], this.#light, ASIDE, back));
    const heap = fruitOf(craft, KIND[of], 90, `${ASIDE}bool only(){return aside()>.96;}`);
    heap.group.position.z = -back;
    craft.group.add(heap.group);
    let n = 0;
    for (const at of trays(0.23)) heap.set(n, at, n++);
    heap.done(n);
    craft.own(this);
    craft.solid(0, 0.1 - back, 6.3, 1.8);
  }
  /** `me`: where whoever plays is, as it sees it, or null when nobody is in this street. */
  step(dt: number, me: readonly [x: number, z: number] | null) {
    this.#t += dt;
    const near = !!me && Math.hypot(me[0], me[1] - 3) < NEAR;
    const by = this.#calm ? 1 : dt / TAKES;
    this.#on = Math.min(1, Math.max(0, this.#on + (near ? by : -by)));
    const t = this.#t * 23;
    const waves =
      this.#calm || this.#on === 1 || !this.#on ? 1 : Math.sin(t) * Math.sin(t * 2.7) > -0.1 ? 1 : 0.35;
    this.lit = upto1(this.#on * 1.4) * waves;
    this.#light.value = this.lit;
  }
  dispose() {
    for (const g of this.#gives) g();
  }
}
