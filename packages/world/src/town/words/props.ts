import * as T from "three";
import { Model } from "./goods";
import type { Shelf } from "./models";

/** What may lie on the ground beside a thing. */
export type Mark = "crumbs" | "steps" | "star" | "wet" | "soil";
const MARKS: readonly Mark[] = ["crumbs", "steps", "star", "wet", "soil"];
/** Something that is there to see: a thing or two, and what is on the ground under them. */
export interface Lying {
  things: readonly {
    thing: string;
    /** Its biggest side, and where its middle is, from the middle of the place, in metres. */
    size: number;
    at: readonly [x: number, y: number, z: number];
    /** How it is turned, in degrees. */
    turn?: readonly [x: number, y: number, z: number];
    /** It can be lifted, and rises over the head of whoever stands before it. */
    rises?: true;
  }[];
  mark?: Mark;
  /** How wide that is, in metres. */
  wide?: number;
}
/** So high a thing rises over whoever stands before it, in metres. */
const OVER = 1.4;
const S = 256;
const DEG = Math.PI / 180;

/** What is left on the ground, drawn once for all of them. */
export function marks() {
  const canvas = Object.assign(document.createElement("canvas"), { width: S * MARKS.length, height: S });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  let seed = 11;
  const dice = () => {
    seed = (seed * 16807) % 2147483647;
    return seed / 2147483647;
  };
  const draw: Record<Mark, () => void> = {
    crumbs: () => {
      for (let i = 0; i < 46; i++) {
        const [a, r] = [dice() * 2 * Math.PI, 74 + dice() * 46];
        const size = 2.5 + dice() * 6;
        c.fillStyle = ["#7a4a24", "#a9713a", "#c98f4e", "#5b3314"][i % 4] as string;
        c.beginPath();
        c.ellipse(Math.cos(a) * r, Math.sin(a) * r * 0.9, size, size * 0.7, a, 0, 7);
        c.fill();
      }
    },
    // Dark soles with a light edge, because the stones under them are brown too.
    steps: () => {
      for (let i = 0; i < 3; i++) {
        const side = i % 2 ? 1 : -1;
        c.save();
        c.translate(side * 30 + (i - 1) * 20, 76 - i * 76);
        c.rotate(0.24 + side * 0.06);
        const sole = (more: number) => {
          c.beginPath();
          c.ellipse(0, -15, 18 + more, 29 + more, 0, 0, 7);
          c.ellipse(0, 28, 13 + more, 17 + more, 0, 0, 7);
          c.fill();
        };
        c.fillStyle = "rgba(255,240,206,.92)";
        sole(4.5);
        c.fillStyle = "#2b1c1a";
        sole(0);
        c.fillStyle = "rgba(255,240,206,.75)";
        for (const y of [-31, -18, -5]) c.fillRect(-11, y, 22, 4);
        c.restore();
      }
    },
    star: () => {
      c.strokeStyle = "#fff6d8";
      c.lineJoin = c.lineCap = "round";
      for (const [wide, much] of [
        [15, 0.5],
        [9, 1],
      ] as const) {
        c.globalAlpha = much;
        c.lineWidth = wide;
        c.beginPath();
        for (let i = 0; i <= 5; i++) {
          const a = (i * 4 * Math.PI) / 5 - Math.PI / 2;
          c.lineTo(Math.cos(a) * 100, Math.sin(a) * 100 + 6);
        }
        c.stroke();
      }
      c.globalAlpha = 1;
      // Chalk never covers every grain of the stone.
      c.globalCompositeOperation = "destination-out";
      for (let i = 0; i < 900; i++) c.fillRect(dice() * S - S / 2, dice() * S - S / 2, 2, 2);
    },
    wet: () => {
      c.fillStyle = "rgba(60,98,122,.55)";
      c.beginPath();
      c.ellipse(10, 6, 88, 54, 0.1, 0, 7);
      c.ellipse(-62, 30, 34, 22, 0, 0, 7);
      c.ellipse(84, -26, 18, 12, 0, 0, 7);
      c.fill();
      c.fillStyle = "rgba(235,248,255,.5)";
      c.beginPath();
      c.ellipse(-14, -14, 34, 8, -0.15, 0, 7);
      c.fill();
    },
    soil: () => {
      for (let i = 0; i < 150; i++) {
        const [a, r] = [dice() * 2 * Math.PI, Math.sqrt(dice()) * 86];
        c.fillStyle = ["#3f2a1c", "#54382a", "#6a4a33"][i % 3] as string;
        c.beginPath();
        c.ellipse(Math.cos(a) * r, Math.sin(a) * r * 0.8, 9 + dice() * 9, 7 + dice() * 6, a, 0, 7);
        c.fill();
      }
    },
  };
  MARKS.forEach((m, i) => {
    c.save();
    c.beginPath();
    c.rect(i * S, 0, S, S);
    c.clip();
    c.translate((i + 0.5) * S, S / 2);
    draw[m]();
    c.restore();
  });
  const map = new T.CanvasTexture(canvas);
  map.colorSpace = T.NoColorSpace;
  map.premultiplyAlpha = true;
  map.anisotropy = 4;
  return map;
}

/** One place for something to lie. It goes and comes softly, when something else belongs there. */
export class Prop {
  readonly group = new T.Group();
  readonly #models = [new Model(), new Model()] as const;
  readonly #mark: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #u = { map: { value: null as T.Texture | null }, at: { value: 0 }, show: { value: 0 } };
  #shelf: Shelf | null = null;
  #wants: Lying | null = null;
  #has: Lying | null = null;
  #show = 0;
  readonly #place: readonly [x: number, z: number];
  #to: readonly [x: number, y: number, z: number] | null = null;
  #goes = 0;
  /** Somebody stands before it, and would hide it. */
  up = false;
  /** How high it is now. */
  #up = 0;
  /** It was wrong, so it is pale for a moment. */
  pale = false;

  constructor(x: number, z: number, map: T.Texture) {
    this.#place = [x, z];
    this.group.position.set(x, 0, z);
    this.#u.map.value = map;
    this.#mark = new T.Mesh(
      new T.PlaneGeometry(1, 1).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        premultipliedAlpha: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2,
        polygonOffsetUnits: -2,
        uniforms: this.#u,
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader: `uniform sampler2D map;uniform float at,show;varying vec2 q;void main(){gl_FragColor=texture2D(map,vec2((at+clamp(q.x,.01,.99))/${MARKS.length}.,q.y))*show;}`,
      }),
    );
    this.#mark.position.y = 0.018;
    this.#mark.renderOrder = 1;
    this.group.add(this.#mark, ...this.#models.map((m) => m.mesh));
    this.group.visible = false;
  }
  lay(what: Lying | null, shelf: Shelf | null) {
    this.#wants = what;
    this.#shelf = shelf;
  }
  /** It goes to where it is needed, and back to its place when something else is there. */
  go(to: readonly [x: number, y: number, z: number] | null) {
    this.#to = to;
    this.#goes = 0;
  }
  #put(what: Lying | null) {
    this.#has = what;
    const { mark, wide = 1.2 } = what ?? {};
    this.#mark.visible = !!mark;
    if (mark) this.#u.at.value = MARKS.indexOf(mark);
    this.#mark.scale.set(wide, 1, wide);
    this.#models.forEach((m, i) => {
      const is = what?.things[i];
      const shape = is && this.#shelf?.shapes.get(is.thing);
      m.mesh.visible = !!shape;
      if (!is || !shape || !this.#shelf) return;
      const { x, y, z } = m.lay(shape, this.#shelf.painting);
      m.mesh.scale.setScalar(is.size / Math.max(x, y, z));
      m.mesh.position.set(...is.at);
      const [a = 0, b = 0, c = 0] = is.turn ?? [];
      m.mesh.rotation.set(a * DEG, b * DEG, c * DEG, "YXZ");
    });
  }
  step(dt: number, shown: boolean, calm: boolean) {
    const stays = shown && this.#wants === this.#has && !!this.#has;
    const by = calm ? 1 : dt / 0.28;
    this.#show = Math.min(1, Math.max(0, this.#show + (stays ? by : -by)));
    if (this.#show === 0 && this.#wants !== this.#has) this.#put(this.#wants);
    const k = this.#show * this.#show * (3 - 2 * this.#show);
    const [x, z] = this.#place;
    const [tx, ty, tz] = this.#to ?? [x, 0, z];
    this.#up += ((this.up && !this.#to ? OVER : 0) - this.#up) * (calm ? 1 : 1 - Math.exp(-dt * 7));
    this.#goes = Math.min(1, this.#goes + (calm ? 1 : dt / 0.9));
    const go = T.MathUtils.smootherstep(this.#goes, 0, 1);
    this.group.position.set(
      T.MathUtils.lerp(x, tx, go),
      T.MathUtils.lerp(0, ty, go) + (this.#to ? 0.5 * Math.sin(go * Math.PI) : 0),
      T.MathUtils.lerp(z, tz, go),
    );
    this.group.visible = k > 0.01;
    this.group.scale.setScalar(Math.max(0.01, k));
    this.#u.show.value = k * (this.pale ? 0.4 : 1);
    this.#models.forEach((m, i) => {
      const is = this.#has?.things[i];
      if (is) m.mesh.position.y = is.at[1] + (is.rises ? this.#up : 0);
    });
    for (const m of this.#models) m.pale.value += ((this.pale ? 1 : 0) - m.pale.value) * Math.min(1, dt * 8);
  }
  dispose() {
    this.#mark.geometry.dispose();
    this.#mark.material.dispose();
  }
}
