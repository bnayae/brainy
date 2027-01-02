import * as T from "three";
import type { Shot, Stage } from "../live";
import { Craft, INK } from "./craft";
import { GROUNDS } from "./grounds";

/** In the open corner, under the trees that bloom. */
const X = 1.55;
const TOP = -1.15;
const LOW = 1.3;
/** Where the four numbers lie: the first fraction and the second one, the top numbers and then the bottom ones. */
export const CORNERS = [
  [-X, TOP],
  [X, TOP],
  [-X, LOW],
  [X, LOW],
] as const;
/** What ties two of them: a wing goes across, from a top number to the bottom one of the other, and the body ties the bottoms. */
export type Tie = "first" | "second" | "body";
const TIES: Readonly<Record<Tie, readonly [number, number]>> = {
  first: [0, 3],
  second: [1, 2],
  body: [2, 3],
};
const COLOURS: Readonly<Record<Tie, string>> = { first: "#ff9f43", second: "#4fd0dc", body: "#c58bff" };
/** Where what comes out is written: over the wings, and under the body. */
const SAYS: Readonly<Record<Tie, readonly [number, number, number]>> = {
  first: [-X - 0.3, 0.5, TOP - 1.3],
  second: [X + 0.3, 0.5, TOP - 1.3],
  body: [0, 0.35, LOW + 0.85],
};
const order = ["first", "second", "body"] as const;

/** Two fractions on the ground, and a butterfly that comes alive when the right numbers are tied. */
export class Meadow {
  readonly craft: Craft;
  readonly #ties: Record<Tie, { mesh: T.Mesh<T.BufferGeometry, T.ShaderMaterial>; to: number; much: number }>;
  readonly #wrong: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  readonly #lead: T.Mesh<T.BufferGeometry, T.ShaderMaterial>;
  #said: Partial<Record<Tie, T.Mesh>> = {};
  #sign: T.Mesh[] = [];
  #was = "";
  readonly #flier = new T.Group();
  readonly #wings: T.Object3D[] = [];
  #flies = false;
  #time = 0;
  #upright = true;
  readonly #calm: boolean;

  readonly #lines: readonly T.Object3D[];
  constructor(stage: Stage) {
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUNDS.butterfly);
    this.craft = craft;
    // The line of each fraction.
    const line = craft.brick({ wide: 1.7, high: 0.07, deep: 0.16, color: "#f6ecd4", seed: 3 });
    this.#lines = [-X, X].map((x) => craft.add(line.clone(), x, 0, (TOP + LOW) / 2));
    const tie = (
      from: readonly [number, number],
      to: readonly [number, number],
      bent: number,
      color: string,
    ) => {
      const mesh = new T.Mesh(craft.own(ribbon(from, to, bent)), craft.own(light(color)));
      mesh.renderOrder = 3;
      mesh.visible = false;
      return craft.add(mesh, 0, 0.05, 0);
    };
    const make = (t: Tie, bent: number) => ({
      mesh: tie(CORNERS[TIES[t][0]] ?? [0, 0], CORNERS[TIES[t][1]] ?? [0, 0], bent, COLOURS[t]),
      to: 0,
      much: 0,
    });
    this.#ties = { first: make("first", 0.95), second: make("second", 0.95), body: make("body", 0.42) };
    this.#wrong = tie([0, 0], [1, 0], 0.3, "#ff5a48");
    this.#lead = tie([0, 0], [1, 0], 0, "#fff1c8");
    const wing = craft.plain("#ffffff", 1, {
      map: craft.own(painting()),
      transparent: true,
      side: T.DoubleSide,
      depthWrite: false,
    });
    for (const side of [-1, 1]) {
      const hinge = new T.Group();
      const w = new T.Mesh(
        craft.own(new T.PlaneGeometry(1.25, 1.6).rotateX(-Math.PI / 2).translate(0.64, 0, 0)),
        wing,
      );
      hinge.add(w);
      hinge.scale.x = side;
      this.#wings.push(hinge);
      this.#flier.add(hinge);
    }
    const body = new T.Mesh(
      craft.own(new T.CapsuleGeometry(0.07, 0.8, 4, 8).rotateX(Math.PI / 2)),
      craft.plain(INK),
    );
    this.#flier.add(body);
    this.#flier.visible = false;
    craft.add(this.#flier);
  }
  /**
   * `numbers`: the four of them, as `CORNERS` lie. `tied`: what is written for each tie that is there. `wrong`: two corners that were tied and don't belong together.
   * `sign`: between the two fractions. `flies`: all of it is there, and the butterfly goes up.
   */
  show(
    sign: string,
    numbers: readonly number[],
    tied: Partial<Record<Tie, string>>,
    wrong: readonly [number, number] | null,
    flies: boolean,
  ) {
    const key = JSON.stringify([sign, numbers, tied, wrong, flies]);
    if (key === this.#was) return;
    this.#was = key;
    const { craft } = this;
    for (const t of order) {
      const text = tied[t];
      const tie = this.#ties[t];
      const old = this.#said[t];
      tie.to = text ? 1 : 0;
      if (!text && old) {
        craft.group.remove(old);
        delete this.#said[t];
      }
      if (text && !old) {
        const o = craft.add(craft.words(text, 1.75, COLOURS[t]), ...SAYS[t]);
        craft.send(o, SAYS[t], { from: SAYS[t], born: 0, size: 1, after: 0.45, long: 0.3 });
        this.#said[t] = o;
      }
    }
    for (const o of this.#sign) craft.group.remove(o);
    this.#sign = [craft.add(craft.words(sign, 1.2), 0, 0.3, (TOP + LOW) / 2)];
    // Their circles are gone when it is whole, and the numbers stay.
    if (flies)
      numbers.forEach((n, i) => {
        const [x, z] = CORNERS[i] ?? [0, 0];
        this.#sign.push(craft.add(craft.words(`${n}`, 1.3), x, 0.2, z));
      });
    this.#wrong.visible = !!wrong;
    if (wrong) {
      const [a = [0, 0], b = [0, 0]] = wrong.map((i) => CORNERS[i]);
      this.#wrong.geometry.dispose();
      this.#wrong.geometry = craft.own(ribbon(a as [number, number], b as [number, number], 0.3));
      uniform(this.#wrong, "much", 1);
      uniform(this.#wrong, "broken", 1);
    }
    if (flies && !this.#flies) this.#time = 0;
    this.#flies = flies;
  }
  /** `from`: the corner that one ties from. The ribbon goes along with whoever holds it. */
  step(dt: number, cam: T.Camera, at: readonly [x: number, z: number] | null, from: number | null) {
    this.#time += dt;
    for (const t of order) {
      const tie = this.#ties[t];
      tie.much = this.#calm
        ? tie.to
        : tie.much + Math.sign(tie.to - tie.much) * Math.min(dt * 2, Math.abs(tie.to - tie.much));
      tie.mesh.visible = tie.much > 0.01;
      uniform(tie.mesh, "much", tie.much);
      uniform(tie.mesh, "time", this.#calm ? 0 : this.#time);
    }
    const start = from === null ? null : CORNERS[from];
    const me = at && this.craft.in(...at);
    const far = start && me ? Math.hypot(me[0] - start[0], me[1] - start[1]) : 0;
    this.#lead.visible = far > 0.8;
    if (start && me && far > 0.8) {
      this.#lead.geometry.dispose();
      this.#lead.geometry = ribbon(start, me, 0);
      uniform(this.#lead, "much", 1);
      uniform(this.#lead, "time", this.#time);
    }
    this.#fly(dt);
    // Without the numbers over and under them they are only two bars that lie in the street.
    for (const line of this.#lines) line.visible = !!at;
    this.craft.step(dt, cam, !!at);
  }
  #fly(_dt: number) {
    const f = this.#flier;
    f.visible = this.#flies;
    if (!this.#flies) return;
    const t = this.#calm ? 1.2 : this.#time;
    const k = Math.min(1, t / 1.6);
    const e = k * k * (3 - 2 * k);
    f.scale.setScalar(0.6 + 0.9 * e);
    // Upright it rests over the numbers. On a wide picture the words are there, and the room is beside them.
    const [x, y, z] = this.#upright ? [0, 1.5, -1.7] : [3.3, 0.9, 0];
    f.position.set(
      (x + Math.sin(t * 0.9) * 0.3) * e,
      0.3 + y * e + Math.sin(t * 2.3) * 0.12 * e,
      (TOP + LOW) / 2 + z * e,
    );
    f.rotation.set(0.35, Math.sin(t * 0.9 + 1.2) * 0.35 * e, 0);
    const flap = this.#calm ? 0.35 : 0.5 + 0.55 * Math.sin(t * 9);
    this.#wings.forEach((w) => {
      w.rotation.z = flap * w.scale.x;
    });
  }
  shot(upright: boolean): Shot {
    this.#upright = upright;
    return upright
      ? this.craft.shot([0, 9.6, 9.9], [0, 0, 0.7], 59)
      : this.craft.shot([0, 6.4, 9], [0, 0, 1.3], 41);
  }
  dispose() {
    this.#lead.geometry.dispose();
    this.craft.dispose();
  }
}
const uniform = (m: T.Mesh<T.BufferGeometry, T.ShaderMaterial>, name: string, v: number) => {
  (m.material.uniforms[name] as T.IUniform<number>).value = v;
};

/** A band from one corner to another. Bent, it opens into a loop, as a wing does. */
function ribbon(
  [x, z]: readonly [number, number],
  [p, q]: readonly [number, number],
  bent: number,
): T.BufferGeometry {
  const far = Math.hypot(p - x, q - z) || 1;
  const [u, v] = [(p - x) / far, (q - z) / far];
  const g = new T.BufferGeometry();
  const xyz: number[] = [];
  const along: number[] = [];
  const index: number[] = [];
  const many = 40;
  const [mx, mz] = [(x + p) / 2, (z + q) / 2];
  const point = (t: number, r: number): [number, number] => {
    if (!bent) {
      const s = -far / 2 + far * t;
      return [mx + u * s - v * r, mz + v * s + u * r];
    }
    const a = t * Math.PI * 2;
    const [long, wide] = [far / 2 + 0.95 + r, bent + r];
    return [
      mx + u * Math.cos(a) * long - v * Math.sin(a) * wide,
      mz + v * Math.cos(a) * long + u * Math.sin(a) * wide,
    ];
  };
  for (let i = 0; i <= many; i++) {
    for (const side of [-1, 1]) {
      const [a, b] = point(i / many, side * 0.16);
      xyz.push(a, 0, b);
      along.push(i / many, side);
    }
    if (i < many) {
      const o = i * 2;
      index.push(o, o + 1, o + 2, o + 1, o + 3, o + 2);
    }
  }
  g.setAttribute("position", new T.Float32BufferAttribute(xyz, 3));
  g.setAttribute("along", new T.Float32BufferAttribute(along, 2));
  g.setIndex(index);
  return g;
}
const light = (color: string) =>
  new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      hue: { value: new T.Color(color) },
      much: { value: 0 },
      time: { value: 0 },
      broken: { value: 0 },
    },
    vertexShader:
      "attribute vec2 along;varying vec2 v;void main(){v=along;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
    fragmentShader:
      "uniform vec3 hue;uniform float much,time,broken;varying vec2 v;void main(){float e=abs(v.y),line=smoothstep(.6,.34,e),soft=(1.-smoothstep(.3,1.,e))*.4,on=step(v.x,much),run=.5+.5*sin(v.x*38.-time*7.),gap=mix(1.,smoothstep(.0,.08,abs(fract(v.x*18.)-.5)-.17),broken);gl_FragColor=vec4(mix(hue,vec3(1.),line*.35*run),max(line*gap,soft)*on);}",
  });
/** One wing, from the body outwards: the upper part and the lower one. */
function painting(): T.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 328;
  const g = c.getContext("2d") as CanvasRenderingContext2D;
  const part = (from: string, to: string, draw: () => void, x: number, y: number, r: number) => {
    const paint = g.createRadialGradient(x - 40, y, 6, x, y, r);
    paint.addColorStop(0, from);
    paint.addColorStop(1, to);
    g.beginPath();
    draw();
    g.closePath();
    g.fillStyle = paint;
    g.fill();
    g.lineWidth = 9;
    g.strokeStyle = INK;
    g.lineJoin = "round";
    g.stroke();
  };
  part(
    "#ffd873",
    "#ff7d4d",
    () => {
      g.moveTo(8, 168);
      g.bezierCurveTo(40, 60, 130, -6, 214, 18);
      g.bezierCurveTo(262, 40, 236, 150, 150, 178);
      g.bezierCurveTo(90, 192, 40, 184, 8, 168);
    },
    130,
    100,
    130,
  );
  part(
    "#a7ecf0",
    "#2aa3ad",
    () => {
      g.moveTo(8, 172);
      g.bezierCurveTo(70, 180, 150, 190, 178, 226);
      g.bezierCurveTo(196, 280, 130, 330, 80, 300);
      g.bezierCurveTo(40, 270, 16, 220, 8, 172);
    },
    100,
    240,
    90,
  );
  g.fillStyle = "#fff8e6";
  for (const [x, y, r] of [
    [190, 52, 11],
    [206, 84, 8],
    [160, 250, 9],
    [132, 282, 7],
  ] as const) {
    g.beginPath();
    g.arc(x, y, r, 0, 7);
    g.fill();
  }
  const t = new T.CanvasTexture(c);
  t.colorSpace = T.SRGBColorSpace;
  return t;
}
