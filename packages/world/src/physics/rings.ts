import * as T from "three";
import type { Rings } from "../town/live";
import { RING, type StageName, spots } from "./place";
import { type Word, Words } from "./words";

const WIDE = 1.9;
/**
 * The circles that one chooses from: a thin line of light in the stones of the path. The one that someone stands in is
 * full of light. Only those of the place where one chooses now are there.
 */
export class Circles implements Rings {
  readonly group = new T.Group();
  next = -1;
  /** What is written under each, from right to left. Null: that circle isn't there. */
  #now: readonly (string | null)[] = [];
  #stage: StageName = "tree";
  #time = 0;
  #inside = -1;
  readonly #words = new Words();
  readonly #plane = new T.PlaneGeometry(2 * WIDE, 2 * WIDE).rotateX(-Math.PI / 2);
  readonly #all;

  constructor() {
    this.group.add(this.#words.group);
    this.#all = spots.map(() => {
      const u = { lit: { value: 0 }, call: { value: 0 }, show: { value: 0 } };
      const mesh = new T.Mesh(
        this.#plane,
        new T.ShaderMaterial({
          transparent: true,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -3,
          polygonOffsetUnits: -3,
          uniforms: u,
          vertexShader:
            "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
          fragmentShader: `varying vec2 q;uniform float lit,call,show;
void main(){float r=length(q)/mix(1.25,1.,show),w=fwidth(r),on=max(lit,call*.5);
 float in_=smoothstep(1.+w,1.-w,r),rim=smoothstep(w+.022,.0,abs(r-.965)),thin=smoothstep(w+.008,.0,abs(r-.82));
 vec3 c=mix(vec3(.10,.13,.22),mix(vec3(.62,.44,.10),vec3(1.,.80,.30),smoothstep(1.,.2,r)),on);
 float line=max(rim,thin*.75),beyond=smoothstep(1.9,1.,r)*(1.-in_),glow=beyond*beyond*on;
 c=mix(c,mix(vec3(1.,.96,.88),vec3(1.,.90,.55),on),line);
 float a=max(in_*mix(.62,.90,on),line);c=mix(c,vec3(1.,.78,.32),step(a,.001));
 gl_FragColor=vec4(c,max(a,glow*.62)*show);}`.replaceAll("in_", "inner"),
        }),
      );
      mesh.scale.setScalar(RING);
      mesh.renderOrder = 1;
      this.group.add(mesh);
      return { mesh, u };
    });
  }
  show(stage: StageName, words: readonly (string | null)[]) {
    this.#stage = stage;
    this.#now = words;
  }
  /** Is this circle there to be chosen? */
  has(i: number) {
    const s = spots[i];
    return !!s && s.stage === this.#stage && this.#now[i % 3] != null;
  }
  wake() {}
  step(dt: number, inside: number, calm: boolean) {
    this.#time += dt;
    this.#inside = inside;
    const to = (v: number, goal: number, quick: number) =>
      calm ? goal : v + (goal - v) * (1 - Math.exp(-dt * quick));
    this.#all.forEach(({ mesh, u }, i) => {
      const s = spots[i];
      if (!s) return;
      mesh.position.set(s.x, 0.02, s.z);
      const there = this.has(i);
      u.show.value = to(u.show.value, there ? 1 : 0, 7);
      mesh.visible = u.show.value > 0.01;
      u.lit.value = to(u.lit.value, there && i === inside ? 1 : 0, 10);
      u.call.value =
        i === this.next && i !== inside ? (calm ? 0.8 : 0.55 + 0.45 * Math.sin(this.#time * 4)) : 0;
    });
  }
  /** The words under them face whoever looks, so they come after the camera. */
  write(eye: T.PerspectiveCamera, high: number) {
    const words: Word[] = spots.flatMap((s, i) => {
      const text = this.has(i) ? this.#now[i % 3] : null;
      if (!text) return [];
      const show = this.#all[i]?.u.show.value ?? 0;
      return [{ key: "under", text, lies: true, at: new T.Vector3(s.x, 0.12, s.z + RING + 0.3), size: 18, gold: i === this.#inside, show }]; // biome-ignore format: in a line
    });
    this.#words.step(words, eye, high);
  }
  dispose() {
    this.#words.dispose();
    this.#plane.dispose();
    for (const { mesh } of this.#all) mesh.material.dispose();
  }
}
