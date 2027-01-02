import type { Showing } from "@brainy/game-sdk";
import * as T from "three";
import type { PlayGoal } from "../../plays/play";
import type { Made, Task, Three } from "../data";
import type { Dot, Molecule } from "../glass";
import type { Tag } from "../names";

export const V = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
export const ease = (a: number, b: number, x: number) => T.MathUtils.smootherstep(x, a, b);
export const mix = T.MathUtils.lerp;
export const UP = V(0, 1, 0);

/** From where a stage is seen: the point on the ground before it, how far behind that the eye is and how high, and what it looks at. */
export interface View {
  foot: [x: number, z: number];
  /** Which way the eye looks, in degrees: 0 is towards -z. */
  yaw: number;
  back: number;
  high: number;
  to: Three;
  fov: number;
}
/** One moment of a stage. */
export interface Now {
  dt: number;
  /** Seconds since somebody came. */
  t: number;
  her: T.Vector3;
  /** The picture is higher than wide. */
  up: boolean;
  calm: boolean;
  /** How much of it is there, from 0 to 1. */
  on: number;
  /** Somebody is on it. */
  here: boolean;
  /** Somebody walks by and could stop, or walks about and doesn't get here: the stone calls them. */
  near: boolean;
}
/** Everything that is drawn of glass, and its letters. */
export interface Drawn {
  list: Molecule[];
  dots: Dot[];
  tags: Tag[];
}
export type Sounds = "tap" | "right" | "place" | "throw";

/** Where a stage is for whoever isn't there yet, and where its name hangs. */
export interface StageGoal extends PlayGoal {
  hangs: readonly [x: number, y: number, z: number];
}
/** A place in the street where the player does something with molecules. */
export interface Stage {
  /** Three of them are steps of one ladder, and have the same place before the wall. */
  readonly goal: StageGoal;
  /** There is something to do in it now. Without it there always is. */
  readonly open?: boolean;
  /** What lies on the ground, and belongs to the scene of the street. */
  readonly ground: T.Object3D;
  /** What hangs in the air and isn't made of balls. It is drawn over the finished picture. */
  readonly over?: T.Object3D;
  /** What grows darker around it: the wall of the elements, or every house. */
  readonly quiet: "wall" | "street";
  /** How dark it gets, from 0 to 1. Without it all the way. */
  readonly dark?: number;
  /** The elements whose windows stay lit on a dark wall. */
  readonly lit?: readonly string[];
  /** Whether somebody at this point is on it. `was`: they were until now, and so a little further counts too. */
  holds(x: number, z: number, was: boolean): boolean;
  /** It lies on the way, so it begins only with whoever stops there or steps on its stone. */
  readonly aside?: boolean;
  view(up: boolean): View;
  /** Somebody came. */
  begin(): void;
  step(now: Now, out: Drawn): void;
  says(): Task;
  act(): void;
  hint(): void;
  /** Looks at another one of the same kind, and turns its steps. */
  example?(way: Showing): void;
  /** What is asked of somebody who is on no stage. */
  errand?(her: T.Vector3): Task | null;
  /** What is finished, for whoever wants to say more about it. */
  made(): Made[];
  /** The element of the wall that somebody points at. */
  readonly pointsAt?: string;
  /** The street is closed. */
  dispose?(): void;
}

/** All of them are made before the wall of the elements, one step after the other. */
export const WALL: StageGoal = {
  id: "wall",
  name: "בונים מולקולות",
  drawing:
    "M12 11a3.200 3.200 0 1 0 0-6.400a3.200 3.200 0 0 0 0 6.400M5.800 20.500a2.300 2.300 0 1 0 0-4.600a2.300 2.300 0 0 0 0 4.600M18.200 20.500a2.300 2.300 0 1 0 0-4.600a2.300 2.300 0 0 0 0 4.600M10.300 10.600L7.200 16.200M13.700 10.600l3.100 5.600",
  at: [-1.86, -20.6],
  sight: [-1.86, 2.2, -24],
  hangs: [-1.86, 3.4, -26],
};

/** The stones of the street are six-sided. This is half of how far apart two sides of one are, a little inside its joint. */
const STONE = (0.62 * Math.sqrt(3)) / 2;
/** One stone of the street with a line of light round it: a circle to stand in that belongs to the floor. */
export class Stone {
  readonly mesh: T.Mesh;
  readonly #u = {
    c: { value: V(1, 1, 1) },
    lit: { value: 0 },
    call: { value: -1 },
    show: { value: 1 },
  };
  constructor(colour: Three, x: number, z: number) {
    this.#u.c.value.set(...colour);
    this.mesh = new T.Mesh(
      new T.PlaneGeometry(5, 5).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.CustomBlending,
        blendSrc: T.OneFactor,
        blendDst: T.OneMinusSrcAlphaFactor,
        uniforms: this.#u,
        vertexShader:
          "varying vec2 q;void main(){q=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        // `call`: the same six sides once more, running outwards.
        fragmentShader: `uniform vec3 c;uniform float lit,call,show;varying vec2 q;
void main(){vec2 a=abs(q);float e=max(a.y,a.x*.866+a.y*.5)-${STONE.toFixed(4)},l=smoothstep(.034,.012,abs(e+.03)),in_=step(e,-.03)*(.10+.22*lit)*(.55+.45*smoothstep(-.55,0.,e)),g=exp(-abs(e+.03)*7.)*(.26+.26*lit)+exp(-max(0.,e)*2.6)*.16*(1.+1.6*lit)*step(0.,e);
 vec3 o=mix(c,vec3(1.),.55)*l+c*(in_+g);if(call>0.)o+=mix(c,vec3(1.),.4)*smoothstep(.05,.0,abs(e-call*.75))*(1.-call)*.9;o*=smoothstep(2.3,1.2,length(q));gl_FragColor=vec4(o,l*.6+in_*.35)*show;}`,
      }),
    );
    this.mesh.renderOrder = 2;
    this.place(x, z);
  }
  place(x: number, z: number) {
    this.mesh.position.set(x, 0.012, z);
  }
  /** `lit`: how bright. `call`: from 0 to 1 a ring of light runs outwards, and below 0 there is none. */
  set(lit: number, call: number, show: number) {
    this.#u.lit.value = lit;
    this.#u.call.value = call;
    this.#u.show.value = show;
    this.mesh.visible = show > 0.01;
  }
  has(p: T.Vector3) {
    const { x, z } = this.mesh.position;
    return Math.hypot(p.x - x, p.z - z) < 0.78;
  }
}
