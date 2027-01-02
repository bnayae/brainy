import * as T from "three";
import { bytes, kindOf } from "../street/load";
import { Air, type Flow, hueOf } from "./air";
import { fragment, ink, vertex } from "./glsl";
import { type Cheek, Light } from "./light";
import { LIP, type Place } from "./lips";
import { lerp, smooth as sm } from "./math";
import { blend, type Mix, type Pose, type PoseName, poseNames, poses, waits } from "./poses";
import { Shape } from "./shape";

const url = {
  light: new URL("../../assets/mouth/light.bin", import.meta.url).href,
  skin: new URL("../../assets/mouth/skin.avif", import.meta.url).href,
};
/** What a mouth is made of, for whoever brings it ahead. */
export const mouthFiles = () => Object.values(url);

/** Where the camera stands: what it looks at, how far round (90 is beside her), how high, and how many centimetres it sees. */
const SHOTS = {
  /** She speaks to us, and her cheek is closed. */
  speaks: { to: [0.15, -0.75, -0.6], round: 41, high: 1, sees: 8.8 },
  /** A little more from the side, and one sees through her cheek. */
  shows: { to: [0.1, -0.65, -1], round: 51, high: 2, sees: 9 },
} as const;
const FOV = 28;

/** What all the mouths share: the light, her painted skin, and every pose, which is worked out only once. */
export class MouthKit {
  readonly #shapes = new Map<PoseName, { at: Float32Array; normal: Float32Array }[]>();
  readonly #shape = new Shape();
  private constructor(
    readonly light: Light,
    readonly skin: T.Texture,
  ) {
    for (const name of poseNames) if (!waits(name)) this.of(name);
  }
  /** A pose with its light, before a word needs it. */
  ready(name: PoseName) {
    this.of(name);
    this.light.of(name, "G");
  }
  /** Every part that moves, in one pose. */
  of(name: PoseName) {
    const old = this.#shapes.get(name);
    if (old) return old;
    this.#shape.set(poses[name]);
    const made = this.#shape.moves.map((m) => ({
      at: m.at.slice(),
      normal: ((m.shape.attributes.normal as T.BufferAttribute).array as Float32Array).slice(),
    }));
    this.#shapes.set(name, made);
    return made;
  }
  static async load(onBytes?: (n: number) => void, signal?: AbortSignal): Promise<MouthKit> {
    const [light, picture] = await Promise.all([
      Light.load(url.light, onBytes, signal),
      bytes(url.skin, onBytes, signal).then((b) =>
        createImageBitmap(new Blob([b], { type: kindOf(url.skin) }), {
          imageOrientation: "flipY",
          colorSpaceConversion: "none",
        }),
      ),
    ]);
    const skin = new T.Texture(picture);
    skin.flipY = false;
    skin.minFilter = T.LinearFilter;
    skin.generateMipmaps = false;
    skin.needsUpdate = true;
    return new MouthKit(light, skin);
  }
  dispose() {
    this.#shape.dispose();
    this.skin.dispose();
    (this.skin.image as ImageBitmap).close?.();
  }
}

/** A mouth that speaks, in a round picture of its own. Whoever shows it says which poses it is made of in every moment. */
export class Mouth {
  readonly scene = new T.Scene();
  readonly camera = new T.PerspectiveCamera(FOV, 1, 0.1, 400);
  /** How much one sees into it, from 0 to 1: she turns a little, and a window in her cheek clears. */
  shows = 0;
  /** How strong the light is at the place of the sound. */
  glow = 0;
  pose: Pose = poses.rest;
  readonly #kit: MouthKit;
  readonly #calm: boolean;
  readonly #shape = new Shape();
  readonly #air = new Air();
  readonly #materials: T.Material[] = [];
  /** What is drawn only while one sees through the cheek. */
  readonly #clear: T.Object3D[] = [];
  readonly #u = {
    eye: { value: new T.Vector3() },
    spot: { value: new T.Vector3(0, 0, 9) },
    hot: { value: new T.Color() },
    glow: { value: 0 },
    time: { value: 0 },
    glass: { value: 0 },
    ghosts: { value: 0 },
    farOnly: { value: 0 },
    smile: { value: 0 },
    nook: { value: new T.Vector3(9, 0, 0) },
    grow: { value: 0 },
    skin: { value: null as T.Texture | null },
  };
  #mix: Mix = [["rest", 1]];
  #flow: Flow = { sharp: 0.17, open: 0.55, round: 0.2 };
  #blows = 0;
  #time = 0;
  #lit: number | null = null;

  constructor(kit: MouthKit, calm = false) {
    this.#kit = kit;
    this.#calm = calm;
    this.#u.skin.value = kit.skin;
    // Once in full, for the colours and for what never moves.
    this.#shape.set(poses.rest);
    this.#shape.simple();
    this.#u.nook.value.set(...this.corner);
    this.#dress();
    this.scene.add(this.#shape.group, this.#air.behind, this.#air.before, this.#behind());
    this.say([["rest", 1]]);
  }
  #material(o: T.ShaderMaterialParameters, own: Record<string, { value: number }> = {}) {
    const out = new T.ShaderMaterial({
      vertexShader: vertex,
      fragmentShader: fragment,
      vertexColors: true,
      side: T.DoubleSide,
      ...o,
      uniforms: { ...this.#u, ...own },
    });
    this.#materials.push(out);
    return out;
  }
  #dress() {
    const { lips, tongue, teeth, lit, neck } = this.#shape;
    const solid = this.#material({});
    for (const part of [...lit, neck]) part.mesh.material = solid;
    /** The same form once more, in another material. */
    const also = (to: T.Mesh, material: T.Material, order = 0) => {
      const out = new T.Mesh(to.geometry, material);
      out.frustumCulled = false;
      out.renderOrder = order;
      to.add(out);
      return out;
    };
    // Her face is drawn last, for one sees through it. Before it only its depth, so that the far side doesn't shine through.
    lips.mesh.material = this.#material({ transparent: true });
    lips.mesh.renderOrder = 8;
    also(lips.mesh, this.#material({ transparent: true, colorWrite: false }), 7.9);
    this.#clear.push(also(lips.mesh, this.#material({}, { farOnly: { value: 1 } })));
    const line = (colour: readonly [number, number, number], grow: number, o = {}) =>
      this.#material({ fragmentShader: ink(colour), side: T.BackSide, ...o }, { grow: { value: grow } });
    also(lips.mesh, line([0.27, 0.1, 0.14], 0.055));
    also(tongue.mesh, line([0.27, 0.1, 0.14], 0.065, { transparent: true }), 6.4);
    const thin = line([0.46, 0.24, 0.25], 0.02);
    const see = { side: T.FrontSide, transparent: true };
    const milk = this.#material({ ...see, depthWrite: false }, { ghosts: { value: 1 } });
    const first = this.#material({ ...see, colorWrite: false }, { ghosts: { value: 1 } });
    for (const { mesh } of teeth) {
      also(mesh, thin);
      this.#clear.push(also(mesh, milk, 7), also(mesh, first, 6.9));
    }
  }
  /** The evening behind her: dark, with a little light on each side. */
  #behind() {
    const night = new T.ShaderMaterial({
      depthWrite: false,
      depthTest: false,
      vertexShader: "varying vec2 q;void main(){q=position.xy;gl_Position=vec4(position.xy,1.,1.);}",
      fragmentShader: `varying vec2 q;
float near(vec2 p,float k){return exp(-dot(q-p,q-p)*k);}
void main(){
  vec3 c=vec3(16.,24.,46.)/255.;
  c+=.5*(vec3(.34,.24,.42)*near(vec2(-.9,.35),1.1)+vec3(.05,.16,.30)*near(vec2(.9,-.7),1.2));
  gl_FragColor=vec4(c,1.);
}`,
    });
    this.#materials.push(night);
    const out = new T.Mesh(new T.PlaneGeometry(2, 2), night);
    out.renderOrder = -5;
    out.frustumCulled = false;
    return out;
  }

  /** How it stands now: of which poses, how much of each, and what the air is like. */
  say(mix: Mix, flow: Flow = this.#flow) {
    this.pose = blend(mix);
    this.#mix = mix;
    this.#flow = flow;
    this.#lit = null;
    this.#shape.moves.forEach((sheet, i) => {
      const normal = sheet.shape.attributes.normal as T.BufferAttribute;
      const from = mix.map(([name, much]) => [this.#kit.of(name)[i], much] as const);
      for (const [to, what] of [
        [sheet.at, "at"],
        [normal.array as Float32Array, "normal"],
      ] as const) {
        const [[a, u] = [undefined, 1], [b, t] = [undefined, 0], ...rest] = from;
        const [p, q] = [a?.[what], b?.[what]];
        if (!p) continue;
        if (!q) to.set(p);
        else for (let n = 0; n < to.length; n++) to[n] = (p[n] as number) * u + (q[n] as number) * t;
        for (const [more, w] of rest) {
          const r = more?.[what];
          if (r) for (let n = 0; n < to.length; n++) to[n] = (to[n] as number) + (r[n] as number) * w;
        }
      }
      (sheet.shape.attributes.position as T.BufferAttribute).needsUpdate = true;
      normal.needsUpdate = true;
    });
    this.#shape.open(this.pose.jaw);
    this.#u.smile.value = this.pose.smile;
    this.#u.spot.value.set(...this.pose.touch);
    this.#u.hot.value.setRGB(...hueOf(flow.sharp));
    this.#air.set(this.pose, flow);
  }
  /** The corner of the mouth on the side that one sees. */
  get corner(): Place {
    return [...this.#shape.lips.get(LIP - 1, 0)];
  }
  /** The middle of the upper lip, and of the lower one. */
  get lips(): readonly Place[] {
    const { lips } = this.#shape;
    return [lips.cols / 4, (lips.cols * 3) / 4].map((col) => [...lips.get(LIP - 1, col)] as Place);
  }
  /** Beside the corner on the cheek, for whoever points to the lips. */
  get edge(): Place {
    const { round, spread, smile } = this.pose;
    const wide = lerp(2.6, 1.35, round) + 0.32 * spread + 0.28 * smile;
    return [wide, -0.15, 0.4 - 0.33 * wide * wide * (1 - 0.35 * round)];
  }
  /** The light of the poses, with the window in the cheek as far open as it is now. */
  #lights(glass: number) {
    const from: [Uint8Array, number][] = [];
    for (const [name, much] of this.#mix)
      for (const [cheek, k] of [
        ["", 1 - glass],
        ["G", glass],
      ] as const satisfies [Cheek, number][])
        if (k > 0) from.push([this.#kit.light.of(name, cheek), much * k]);
    let at = 0;
    for (const form of this.#shape.lit) {
      const to = form.light;
      const [[a, u] = [to, 1], [b, t] = [a, 0], ...rest] = from;
      for (let n = 0; n < to.length; n++) to[n] = (a[at + n] as number) * u + (b[at + n] as number) * t + 0.5;
      for (const [c, w] of rest)
        for (let n = 0; n < to.length; n++) to[n] = (to[n] as number) + (c[at + n] as number) * w;
      at += to.length;
      form.lighten();
    }
    this.#lit = glass;
  }
  #look() {
    const { speaks: a, shows: b } = SHOTS;
    const q = this.shows;
    const to = [0, 1, 2].map((k) => lerp(a.to[k] as number, b.to[k] as number, q)) as Place;
    const far = lerp(a.sees, b.sees, q) / 2 / Math.tan((FOV * Math.PI) / 360);
    const round = (lerp(a.round, b.round, q) * Math.PI) / 180;
    const high = (lerp(a.high, b.high, q) * Math.PI) / 180;
    this.camera.position.set(
      to[0] + far * Math.sin(round) * Math.cos(high),
      to[1] + far * Math.sin(high),
      to[2] + far * Math.cos(round) * Math.cos(high),
    );
    this.camera.lookAt(...to);
    this.camera.updateMatrixWorld();
  }
  /** `blows`: how much air goes through it now. Answers whether any air is seen. */
  step(dt: number, blows: number): boolean {
    this.#time += dt;
    this.#blows += (blows - this.#blows) * Math.min(1, dt * 9);
    this.#look();
    const glass = sm(0.2, 1, this.shows);
    if (glass !== this.#lit) this.#lights(glass);
    this.#air.step(this.#calm ? dt * 0.35 : dt, this.#blows, this.shows > 0.01, this.camera.position);
    const u = this.#u;
    u.eye.value.copy(this.camera.position);
    u.time.value = this.#calm ? 0.5 : this.#time;
    u.glow.value = this.glow * this.pose.shine * 0.55;
    u.glass.value = glass;
    for (const o of this.#clear) o.visible = glass > 0.01;
    return this.#blows > 0.01;
  }
  /** Where a place of the mouth is in its picture, from -1 to 1: to the right, and down. */
  on(x: number, y: number, z: number): [x: number, y: number] {
    const q = point.set(x, y, z).project(this.camera);
    return [q.x, -q.y];
  }
  /** Where the tongue touches, or comes nearest. What is deep is shown beside its place while the cheek is closed. */
  get meets(): [number, number] {
    const [, y, z] = this.pose.touch;
    const q = z < -4 ? 1 - this.shows : 0;
    return this.on(0.6 * q, y - 1.35 * q, z + 2.5 * q);
  }
  dispose() {
    this.#shape.dispose();
    this.#air.dispose();
    for (const m of this.#materials) m.dispose();
  }
}
const point = new T.Vector3();
