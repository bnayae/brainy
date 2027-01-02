import * as T from "three";
import { CREWS, type HallName } from "./place";

type Three = readonly [number, number, number];
/** Every kind of light in the mine, and how much of it there is. 1 is as it was painted. */
export const KINDS = ["cold", "lamps", "crew", "fire", "other", "sky", "right", "left", "middle"] as const;
export type Kind = (typeof KINDS)[number];

const WARM: Three = [1, 0.6, 0.27];
/** The colour of each, and how strong it is at 1. The pictures only know how much of a white light reaches a point. */
const IS: Record<HallName, Partial<Record<Kind, { colour: Three; much: number }>>> = {
  air: {
    cold: { colour: [0.4, 0.68, 1], much: 2.7 },
    lamps: { colour: WARM, much: 1.55 },
    crew: { colour: [1, 0.66, 0.32], much: 1.12 },
    fire: { colour: [1, 0.38, 0.1], much: 2.2 },
    other: { colour: [1, 0.38, 0.1], much: 1.5 },
    sky: { colour: [0.42, 0.4, 0.85], much: 0.55 },
  },
  song: {
    cold: { colour: [0.4, 0.68, 1], much: 1.6 },
    lamps: { colour: WARM, much: 1.75 },
    left: { colour: WARM, much: 1.3 },
    middle: { colour: WARM, much: 1.3 },
    right: { colour: WARM, much: 1.3 },
    sky: { colour: [0.36, 0.46, 0.9], much: 1.25 },
  },
};
/** In which picture, and in which colour of it, each light was written (model/mine/pack.py). */
export const WRITTEN: Record<HallName, readonly Kind[]> = {
  air: ["cold", "lamps", "crew", "fire", "other", "sky"],
  song: ["cold", "lamps", "right", "left", "middle", "sky"],
};

/** From the light that a point gets to what one sees, the same for everything in the mine. */
export const FILM = /* glsl */ `
vec3 film_(vec3 x){return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);}
vec3 film(vec3 c){c=min(c,6.)*1.15;float l=dot(c,vec3(.2126,.7152,.0722));c=max(l+(c-l)*1.12,0.);float m=max(max(c.r,c.g),c.b)+1e-5;
 return pow(.55*c*(film_(vec3(m))/m)+.45*film_(c),vec3(.4545));}`;
/** The air between: further off everything sinks into the dark blue of the deep. */
export const MIST = /* glsl */ `
vec3 misty(vec3 c,float far){float f=1.-exp(-max(far-3.,0.)*.030);return c*(1.-f)+vec3(.045,.036,.0765)*f;}`;

/** Light falls in steps, as from a brush. `by` moves the edge of a step, so that it follows what is painted there. */
export const BRUSH = /* glsl */ `
vec3 brush(vec3 l,float by){float x=log2(dot(l,vec3(.3,.59,.11))+1e-4)*1.05+by,k=floor(x);return l*exp2((k+smoothstep(.34,.66,x-k)-x)*.62);}`;

/** One light that shines on what moves: where it is, and what reaches one metre from it. */
interface Lamp {
  kind: Kind;
  /** How much of it there is, where each has its own. */
  own?: { value: number };
  at: Three;
  much: number;
}
export type Lanterns = Record<"air" | "crew" | "song" | "inner", Three[]>;

/** How bright everything is now. Whoever changes it moves `is`, and all that is lit follows. */
export class Lights {
  readonly is: Record<Kind, number> = {
    ...{ cold: 1, lamps: 1, crew: 0.35, fire: 0, other: 0, sky: 1, right: 1, left: 1, middle: 1 },
  };
  /** How far the door of the short arch is open: what the far fire sends into the hall goes through it. */
  readonly open = { value: 1 };
  readonly time = { value: 0 };
  /** All of it, once more: the lift takes one through the dark. */
  readonly all = { value: 1 };
  readonly #uniforms: Record<HallName, T.Vector3[]> = {
    air: WRITTEN.air.map(() => new T.Vector3()),
    song: WRITTEN.song.map(() => new T.Vector3()),
  };
  readonly #lamps: Record<HallName, Lamp[]>;
  /** The four that matter most where somebody is. */
  hall: HallName = "air";
  /** The lantern of each crew. What is painted has only all of them together (`is.crew`). */
  readonly crews = CREWS.map(() => ({ value: 0.35 }));

  constructor(l: Lanterns) {
    const each = (kind: Kind, all: Three[]) => all.map((at): Lamp => ({ kind, at, much: 1.125 }));
    this.#lamps = {
      air: [
        { kind: "cold", at: [-3, 12.6, -3.4], much: 135 },
        ...each("lamps", l.air),
        ...CREWS.map(({ lamp }, i): Lamp => ({ kind: "crew", at: lamp, much: 1.5, own: this.crews[i] })),
        { kind: "fire", at: [-0.2, 1.25, -15], much: 5.3 },
        { kind: "other", at: [-3, 1.25, -3.4], much: 5.3 },
      ],
      song: [
        { kind: "cold", at: [-6.6, 10.6, 3], much: 60 * 1.69 },
        ...each("lamps", l.song),
        ...(["left", "middle", "right"] as const).flatMap((k, i) => each(k, l.inner.slice(i, i + 1))),
      ],
    };
  }
  /** The lamps and the fires of a hall as water shows them: where each is, and which light of `WRITTEN` it is. */
  mirrored(hall: HallName) {
    const all = this.#lamps[hall]
      .filter((l) => l.kind !== "cold")
      .slice(0, 8)
      .map((l) => new T.Vector4(...l.at, WRITTEN[hall].indexOf(l.kind)));
    while (all.length < 8) all.push(new T.Vector4(0, 0, 0, -1));
    return all;
  }
  /** For the pictures of a hall. */
  of(hall: HallName) {
    return { value: this.#uniforms[hall] };
  }
  /** A flame is never quite still. */
  #breath(kind: Kind) {
    const t = this.time.value;
    const k = KINDS.indexOf(kind) * 1.7;
    const wild = kind === "fire" || kind === "other" ? 0.09 : kind === "cold" || kind === "sky" ? 0 : 0.035;
    return (
      1 +
      wild * (Math.sin(t * 9.1 + k) * 0.5 + Math.sin(t * 5.3 + k * 2) * 0.35 + Math.sin(t * 14.7 + k) * 0.3)
    );
  }
  #colour(hall: HallName, kind: Kind) {
    const it = IS[hall][kind];
    return it
      ? new T.Vector3(...it.colour).multiplyScalar(it.much * this.is[kind] * this.#breath(kind))
      : new T.Vector3();
  }
  step(dt: number, calm: boolean) {
    if (!calm) this.time.value += dt;
    const u = this.#uniforms[this.hall];
    WRITTEN[this.hall].forEach((kind, i) => {
      u[i]?.copy(this.#colour(this.hall, kind)).multiplyScalar(this.all.value);
    });
  }
  /** What shines on a point: the strongest lights, and what comes from everywhere. */
  at(p: T.Vector3, near: { at: T.Vector3; colour: T.Vector3 }[], rest: T.Vector3) {
    const all = this.#lamps[this.hall].map((l) => {
      const at = new T.Vector3(...l.at);
      // Of the cold light only what comes down its shaft is there.
      const beside = Math.hypot(p.x - at.x, p.z - at.z);
      const falls = l.kind === "cold" ? 0.1 + 0.9 * Math.max(0, 1 - Math.max(0, beside - 1.2) / 2.2) : 1;
      const wall = l.kind === "fire" && p.z > -7.4 ? 0.12 + 0.5 * this.open.value : 1;
      const far = Math.max(0.16, at.distanceToSquared(p));
      const own = l.own ? l.own.value / Math.max(0.05, this.is.crew) : 1;
      const colour = this.#colour(this.hall, l.kind).multiplyScalar(
        (own * l.much * falls * wall * this.all.value) / far,
      );
      return { at, colour, far, power: colour.x + colour.y + colour.z };
    });
    all.sort((a, b) => b.power - a.power);
    rest.copy(this.#colour(this.hall, "sky")).multiplyScalar(0.055 * this.all.value);
    all.forEach((l, i) => {
      const to = near[i];
      if (to) {
        to.at.copy(l.at);
        // It is asked for again at every point, so the distance goes out of it.
        to.colour.copy(l.colour).multiplyScalar(l.far);
      }
      // Stone sends back a part of everything.
      rest.addScaledVector(l.colour, to ? 0.16 : 0.5);
    });
  }
}
