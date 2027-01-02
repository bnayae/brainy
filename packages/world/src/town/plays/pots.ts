import * as T from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { Board } from "../../yard/signs";
import type { Shot, Stage } from "../live";
import { Mark } from "./choices";
import { Craft, INK, paintFace, plainly, withPlain } from "./craft";
import type { PlantsPicture } from "./flora/look";
import type { PlantsView } from "./flora/view";
import { sign } from "./paint";
import { drawNeed, drawPlant, type Plant } from "./plant";

/** Beside the way through the garden, before the circle of life, and the tower stands behind it. */
const GROUND = [-1.6, 5.2, 0] as const;
const CALLS = 6.1;
const PADS = 3.9;
const NEXT = 1.68;
const MOST = 6;
/** So long the seven nights take, in seconds, and so often a plant is drawn again meanwhile. */
const LONG = 3.4;
const DRAWN = 1 / 14;
const HIGH = 2.35;
/** How high a pot is, and how high the lamp hangs over the ground. */
const POT = 0.78;
const LAMP = 3.25;

export type Needed = "light" | "water" | "warm";
export interface PotLook {
  from: Plant;
  to: Plant;
  has: Readonly<Record<Needed, boolean>>;
  /** So many glasses of water. Otherwise it is told by pictures what it has. */
  cups: number | null;
  /** The pictures under it. */
  tells: readonly Needed[];
  /** There is more water than it can drink. */
  wet: boolean;
}
export interface PotsLook {
  /** Another name is another task, and everything comes anew. */
  name: string;
  /** How they stand: beside each other, or in two groups with so many in the first. */
  first: number;
  pots: readonly PotLook[];
  /** The nights are over, or go by now. */
  grown: boolean;
  /** They went by before one came. */
  before: boolean;
  /** This one is the one that is asked about. */
  asks: number | null;
}

/** One pot with its plant. All else of it is drawn together with that of the others. */
class One {
  readonly group = new T.Group();
  readonly plant: Board;
  readonly label: Board;
  look: PotLook | null = null;
  size = 1;
  constructor(craft: Craft) {
    this.plant = craft.own(new Board(288, 432, 4));
    this.plant.mesh.scale.setScalar(HIGH);
    this.plant.mesh.position.set(0, POT - 0.1 + HIGH / 2, 0);
    this.label = craft.own(new Board(360, 120, 6));
    this.label.mesh.scale.setScalar(0.5);
    // It lies before the pot, and the ground never covers it.
    this.label.mesh.material.depthTest = false;
    this.group.add(this.plant.mesh, this.label.mesh);
  }
}
/** What all pots have, each drawn in one go for all of them, and for which pots one sees it. */
interface Shared {
  mesh: T.InstancedMesh;
  at: readonly [x: number, y: number, z: number];
  seen: (look: PotLook) => boolean;
}

const between = (a: Plant, b: Plant, k: number): Plant => {
  const mix = (x: number, y: number) => x + (y - x) * k;
  return {
    kind: b.kind,
    tall: mix(a.tall, b.tall),
    leaves: mix(a.leaves, b.leaves),
    large: mix(a.large, b.large),
    pale: mix(a.pale, b.pale),
    hangs: mix(a.hangs, b.hangs),
    brown: mix(a.brown, b.brown),
  };
};
/** The same shape, as it is seen from its other side. */
const turned = (g: T.BufferGeometry) => {
  const back = g.clone();
  back.setIndex([...(g.getIndex()?.array ?? [])].reverse());
  return back;
};

type Shape = [T.BufferGeometry, T.Material];
const M = new T.Matrix4();
/** Pots under lamps in the garden at night, and seven nights that go by in a few moments. */
export class Pots {
  readonly craft: Craft;
  readonly #calm: boolean;
  readonly #all: One[];
  readonly #shared: readonly Shared[];
  /** The light of the lamps, which changes with the nights. */
  readonly #light: T.MeshBasicMaterial;
  /** The ground behind the pots is darker as long as one is at them, or its drawings would be read with the plants. */
  readonly #dusk: Board;
  readonly #moon: Board;
  readonly #marks: Mark[];
  #look: PotsLook | null = null;
  /** How much of the nights is over, from 0 to 1, and how long ago the plants were drawn. */
  #gone = 0;
  #since = 0;
  #night = -1;
  #there = 0;
  readonly #stage: Stage;
  /** What one learns beside them. Its code comes only when somebody opens it. */
  #view: PlantsView | null = null;
  #learns: PlantsPicture | null = null;

  constructor(stage: Stage) {
    this.#stage = stage;
    this.#calm = stage.calm;
    const craft = new Craft(stage, ...GROUND);
    this.craft = craft;
    const { all, light } = this.#make();
    this.#shared = all;
    this.#light = light;
    this.#all = Array.from({ length: MOST }, () => {
      const one = new One(craft);
      craft.group.add(one.group);
      return one;
    });
    this.#dusk = craft.own(new Board(128, 128, 1));
    this.#dusk.draw((c, w) => {
      const g = c.createRadialGradient(w / 2, w / 2, 0, w / 2, w / 2, w / 2);
      g.addColorStop(0, "rgb(10 17 36 / 0.9)");
      g.addColorStop(0.72, "rgb(10 17 36 / 0.84)");
      g.addColorStop(1, "rgb(10 17 36 / 0)");
      c.fillStyle = g;
      c.fillRect(0, 0, w, w);
    });
    this.#dusk.mesh.rotation.x = -Math.PI / 2;
    this.#dusk.mesh.scale.setScalar(13);
    this.#dusk.mesh.visible = false;
    craft.add(this.#dusk.mesh, -GROUND[0], 0.14, -GROUND[1]);
    this.#moon = craft.own(new Board(300, 130, 9));
    this.#moon.mesh.scale.setScalar(0.95);
    this.#moon.mesh.material.depthTest = false;
    craft.add(this.#moon.mesh, 0, 3.1, 0.4);
    this.#marks = Array.from({ length: 4 }, () => new Mark("", [0, 0, 0], 0.66));
    for (const { mesh } of this.#marks) {
      for (const m of [mesh.material].flat()) m.depthTest = false;
      mesh.renderOrder = 8;
      stage.scene.scene.add(mesh);
      stage.scene.glows.push(mesh);
    }
    craft.solid(0, 0, 5, 1.5);
  }
  #make(): { all: Shared[]; light: T.MeshBasicMaterial } {
    const { craft } = this;
    const clay = withPlain(
      craft.painted(256, 128, (c, w, h) => {
        paintFace(c, w, h, "#c8683a", 6, 1);
        const g = c.createLinearGradient(0, 0, w, 0);
        // Light from the left above, all around the same.
        g.addColorStop(0, "rgb(60 20 20 / 0.34)");
        g.addColorStop(0.3, "rgb(255 220 170 / 0.3)");
        g.addColorStop(0.6, "rgb(60 20 20 / 0)");
        g.addColorStop(1, "rgb(60 20 20 / 0.34)");
        c.fillStyle = g;
        c.fillRect(0, 0, w, h);
      }),
    );
    const round = (...at: readonly [r: number, y: number][]) =>
      craft.own(
        new T.LatheGeometry(
          at.map(([r, y]) => new T.Vector2(r, y)),
          28,
          Math.PI,
        ),
      );
    const body = round(
      [0, 0.02],
      [0.33, 0.02],
      [0.44, 0.56],
      [0.53, 0.56],
      [0.55, POT],
      [0.46, POT],
      [0.44, POT - 0.08],
    );
    const soil = craft.own(new T.CircleGeometry(0.45, 24).rotateX(-Math.PI / 2).translate(0, POT - 0.07, 0));
    const edge = round(
      [0, -0.01],
      [0.365, -0.01],
      [0.475, 0.535],
      [0.565, 0.53],
      [0.585, POT + 0.035],
      [0.45, POT + 0.035],
    );
    const shade = round([0.4, 0], [0.34, 0.12], [0.16, 0.27], [0.02, 0.3]);
    const shadeInk = round([0.44, -0.02], [0.375, 0.13], [0.18, 0.305], [0, 0.335]);
    const inside = craft.own(new T.CircleGeometry(0.38, 24).rotateX(Math.PI / 2));
    // A stand behind the pot, from which the lamp hangs over the plant.
    const way = new T.CatmullRomCurve3(
      [
        [0.62, 0, -0.5],
        [0.66, 1.8, -0.56],
        [0.5, 3.35, -0.4],
        [0.12, 3.72, -0.1],
        [0, LAMP + 0.3, 0],
      ].map((p) => new T.Vector3(...(p as [number, number, number]))),
    );
    const tube = (r: number) => craft.own(new T.TubeGeometry(way, 26, r, 7));
    for (const g of [shade, shadeInk, inside]) g.translate(0, LAMP, 0);
    const cone = (c: CanvasRenderingContext2D, w: number, h: number) => {
      const g = c.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, "rgb(255 236 170 / 0.3)");
      g.addColorStop(0.75, "rgb(255 226 140 / 0.16)");
      g.addColorStop(1, "rgb(255 226 140 / 0)");
      c.fillStyle = g;
      c.filter = "blur(5px)";
      c.beginPath();
      c.moveTo(w * 0.33, 0);
      c.lineTo(w * 0.67, 0);
      c.lineTo(w * 0.96, h);
      c.lineTo(w * 0.04, h);
      c.fill();
    };
    /** A glass like a bell, drawn on a sheet that stands before the plant. */
    const bell =
      (fill: string, line: string, flakes: boolean) =>
      (c: CanvasRenderingContext2D, w: number, h: number) => {
        const shape = () => {
          c.beginPath();
          c.moveTo(w * 0.05, h * 0.98);
          c.lineTo(w * 0.05, w * 0.47);
          c.arc(w / 2, w * 0.47, w * 0.45, Math.PI, 0);
          c.lineTo(w * 0.95, h * 0.98);
          c.closePath();
        };
        shape();
        c.fillStyle = fill;
        c.fill();
        c.strokeStyle = line;
        c.lineWidth = w * 0.022;
        c.stroke();
        c.strokeStyle = "rgb(255 255 255 / 0.55)";
        c.lineCap = "round";
        c.lineWidth = w * 0.03;
        c.beginPath();
        c.arc(w / 2, w * 0.47, w * 0.35, Math.PI * 1.06, Math.PI * 1.36);
        c.stroke();
        if (!flakes) return;
        c.strokeStyle = "rgb(255 255 255 / 0.95)";
        c.lineWidth = w * 0.012;
        for (const [x, y, r] of [
          [0.2, 0.3, 0.05],
          [0.78, 0.24, 0.06],
          [0.84, 0.52, 0.045],
          [0.16, 0.56, 0.055],
          [0.72, 0.8, 0.045],
          [0.28, 0.82, 0.04],
        ] as const)
          for (let i = 0; i < 3; i++) {
            const a = (i * Math.PI) / 3 + x * 3;
            c.beginPath();
            c.moveTo(x * w - Math.cos(a) * r * w, y * h - Math.sin(a) * r * w);
            c.lineTo(x * w + Math.cos(a) * r * w, y * h + Math.sin(a) * r * w);
            c.stroke();
          }
      };
    const sheet = (
      w: number,
      h: number,
      wide: number,
      high: number,
      paint: Parameters<Board["draw"]>[0],
      glows = false,
    ): Shape => {
      const b = craft.own(new Board(w, h, 5));
      b.draw(paint);
      const m = b.mesh.material;
      if (glows) m.blending = T.AdditiveBlending;
      return [craft.own(new T.PlaneGeometry(wide, high)), m];
    };
    /** All of one colour or painted, in one shape. */
    const one = (...parts: [T.BufferGeometry, string?][]) =>
      craft.own(mergeGeometries(parts.map(([g, color]) => plainly(g, color))));
    const pot = one(
      [body],
      [soil, "#2c1a16"],
      [tube(0.038), "#3d4a63"],
      [shade, "#4a5c7d"],
      [turned(shade), "#4a5c7d"],
      [inside, "#fff0b8"],
    );
    const line = one([edge, INK], [tube(0.062), INK], [shadeInk, INK]);
    const light = sheet(160, 256, 2, LAMP - 0.1, cone, true);
    const pool = sheet(256, 128, 1.9, 1, (c, w, h) => {
      c.fillStyle = "rgb(90 170 230 / 0.8)";
      c.strokeStyle = "rgb(220 242 255 / 0.9)";
      c.lineWidth = 4;
      c.beginPath();
      c.ellipse(w / 2, h / 2, w * 0.44, h * 0.4, 0, 0, 7);
      c.fill();
      c.stroke();
    });
    pool[0].rotateX(-Math.PI / 2);
    const many = ([shape, paint]: Shape, order: number, at: Shared["at"], seen: Shared["seen"]): Shared => {
      const mesh = craft.many(shape, paint, MOST);
      mesh.renderOrder = order;
      return { mesh, at, seen };
    };
    const always = () => true;
    return {
      light: light[1] as T.MeshBasicMaterial,
      all: [
        many([line, craft.plain(INK, 1, { side: T.BackSide })], 0, [0, 0, 0], always),
        many([pot, clay], 0, [0, 0, 0], always),
        many(pool, 1, [0, 0.02, 0], (p) => p.wet),
        // The dark stands behind the plant, so that one still sees what becomes of it.
        many(
          sheet(256, 448, 1.72, 3, bell("rgb(10 13 42 / 0.72)", "rgb(150 170 230 / 0.95)", false)),
          2,
          [0, 1.55, -0.3],
          (p) => !p.has.light,
        ),
        many(light, 3, [0, (LAMP + 0.1) / 2, 0.02], (p) => p.has.light),
        // Frost is on the glass before it.
        many(
          sheet(256, 448, 1.72, 3, bell("rgb(150 210 255 / 0.26)", "rgb(214 240 255 / 0.95)", true)),
          5,
          [0, 1.55, 0.34],
          (p) => !p.has.warm,
        ),
      ],
    };
  }
  show(look: PotsLook) {
    const before = this.#look;
    this.#look = look;
    const begins = before?.name !== look.name;
    const many = look.pots.length;
    // Whoever chooses something else begins with the plants as they were. The same pots stay as they are.
    const grew = (l: PotsLook | null) => l && JSON.stringify([l.grown, l.pots.map((p) => [p.to, p.cups])]);
    if (begins || grew(before) !== grew(look)) this.#gone = look.grown && (look.before || this.#calm) ? 1 : 0;
    this.#since = 1;
    const size = many > 4 ? 0.68 : many > 2 ? 0.95 : 1.34;
    const step = many > 4 ? 1 : many > 2 ? 1.52 : 2.9;
    const gap = many > 4 && look.first ? 0.34 : 0;
    this.#all.forEach((one, i) => {
      const pot = look.pots[i] ?? null;
      const was = one.look;
      one.look = pot;
      one.group.visible = !!pot;
      if (!pot) return;
      const x = (i - (many - 1) / 2) * step + (i < look.first ? -gap : gap) * (look.first < many ? 1 : 0);
      one.size = size;
      this.#label(one, pot, look.asks === i);
      one.label.mesh.position.set(0, 0.2, many > 2 ? 0.95 : 0.86);
      one.label.mesh.visible = pot.cups === null;
      if (begins || !was) {
        one.group.position.set(x, 0, 0);
        this.craft.send(one.group, [x, 0, 0], { born: 0, size, after: i * 0.07, long: 0.4 });
      } else this.craft.send(one.group, [x, 0, 0], { size, long: 0.4 });
      const mark = this.#marks[i];
      if (mark && pot.cups !== null) {
        mark.write(`${pot.cups}`);
        mark.move(this.craft.out([x, 0.16, 0.85]));
      }
    });
  }
  /** What it has, and what it lacks. */
  #label(one: One, pot: PotLook, asks: boolean) {
    one.label.draw((c, w, h) => {
      c.lineJoin = "round";
      if (asks) {
        c.font = `800 ${h * 0.95}px ${sign.font}`;
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.lineWidth = h * 0.16;
        c.strokeStyle = "rgb(14 20 34 / 0.75)";
        c.strokeText("?", w / 2, h * 0.54);
        c.fillStyle = "#ffffff";
        c.fillText("?", w / 2, h * 0.54);
        return;
      }
      pot.tells.forEach((need, i) => {
        const x = w / 2 + (i - (pot.tells.length - 1) / 2) * h * 0.95;
        const has = pot.has[need];
        c.shadowColor = "rgb(14 20 34 / 0.9)";
        c.shadowBlur = h * 0.12;
        c.strokeStyle = has ? "#ffffff" : "#ff8a6a";
        for (let k = 0; k < 2; k++) drawNeed(c, need, x, h / 2, h * 0.84, !has);
      });
    });
  }
  /** A picture that is before the pots now, or null. */
  learns(look: PlantsPicture | null) {
    this.#learns = look;
    // When it can't come now, whoever opens it again tries again.
    if (!look) this.#failed = false;
    if (look && !this.#view && !this.#failed) void this.#opens();
    this.#view?.show(look);
  }
  #coming = false;
  #failed = false;
  #dead = false;
  async #opens() {
    if (this.#coming) return;
    this.#coming = true;
    try {
      const { PlantsView } = await import("./flora");
      if (this.#dead) return;
      const view = new PlantsView(
        this.#stage,
        this.craft,
        this.spots.map(([x, z]) => [x, z]),
        (upright) => this.shot(upright),
      );
      this.#view = view;
      view.show(this.#learns);
    } catch (e) {
      this.#failed = true;
      console.warn("What one learns of the plants can't come:", e);
    } finally {
      this.#coming = false;
    }
  }
  step(dt: number, cam: T.PerspectiveCamera, on: boolean) {
    this.#view?.step(dt, cam);
    const covered = !!this.#view?.covers;
    this.craft.group.visible = !covered;
    this.craft.step(dt, cam, on);
    const look = this.#look;
    if (!look) return;
    this.#there += ((on ? 1 : 0) - this.#there) * (this.#calm ? 1 : 1 - Math.exp(-dt * (on ? 3 : 8)));
    const was = this.#gone;
    if (look.grown) this.#gone = Math.min(1, was + dt / LONG);
    const goes = look.grown && was < 1;
    this.#since += dt;
    if (this.#since > DRAWN && (goes || this.#since < 900)) {
      // Drawn while they grow, and once more when it is over.
      this.#since = goes ? 0 : 999;
      const k = this.#gone;
      for (const one of this.#all) {
        const pot = one.look;
        if (pot)
          one.plant.draw((c, w, h) => drawPlant(c, w, h, between(pot.from, pot.to, k * k * (3 - 2 * k))));
      }
    }
    // Every night the lamps are a little weaker, and by day brighter.
    const dark = goes ? 0.5 + 0.5 * Math.cos(this.#gone * 7 * Math.PI * 2) : 1;
    this.#light.opacity = 0.2 + 0.5 * dark;
    for (const { mesh, at, seen } of this.#shared) {
      let n = 0;
      for (const { group, look: pot } of this.#all) {
        if (!pot || !group.visible || !seen(pot)) continue;
        const { x, y, z } = group.position;
        const k = group.scale.x;
        mesh.setMatrixAt(n++, M.makeScale(k, k, k).setPosition(x + at[0] * k, y + at[1] * k, z + at[2] * k));
      }
      mesh.count = n;
      mesh.visible = n > 0;
      mesh.instanceMatrix.needsUpdate = true;
    }
    this.#dusk.mesh.material.opacity = this.#there;
    this.#dusk.mesh.visible = this.#there > 0.02;
    const night = goes ? Math.min(7, 1 + Math.floor(this.#gone * 7)) : 0;
    this.#moon.mesh.visible = night > 0 && this.#there > 0.3;
    if (night && night !== this.#night) this.#count(night);
    this.#night = night;
    this.#moon.mesh.quaternion.copy(this.craft.group.quaternion).invert().multiply(cam.quaternion);
    this.#marks.forEach((m, i) => {
      const cups = look.pots[i]?.cups;
      m.step(covered || cups === undefined || cups === null ? 0 : this.#there, cam);
    });
  }
  /** The moon, and which night it is. */
  #count(night: number) {
    this.#moon.draw((c, w, h) => {
      c.shadowColor = "rgb(14 20 34 / 0.9)";
      c.shadowBlur = h * 0.16;
      c.fillStyle = "#fff3c4";
      c.beginPath();
      c.arc(w * 0.3, h * 0.5, h * 0.32, Math.PI * 0.32, Math.PI * 1.62);
      c.quadraticCurveTo(
        w * 0.2,
        h * 0.5,
        w * 0.3 + h * 0.32 * Math.cos(Math.PI * 0.32),
        h * 0.5 + h * 0.32 * Math.sin(Math.PI * 0.32),
      );
      c.fill();
      c.fillStyle = "#ffffff";
      c.font = `800 ${h * 0.72}px ${sign.font}`;
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText(`${night}`, w * 0.66, h * 0.54);
    });
  }
  /** The nights go by now, and nothing can be told from the plants yet. */
  get waits() {
    return !!this.#look?.grown && this.#gone < 1;
  }
  /** The circles of an explanation lie a little nearer to each other than the others. */
  readonly spots = [-1.4, 0, 1.4].map((x) => [x, 4.3] as const);
  get pads() {
    return [-NEXT, 0, NEXT].map((x) => this.craft.spot(x, PADS));
  }
  shot(upright: boolean): Shot {
    return upright
      ? this.craft.shot([0, 7.4, 13.6], [0, 0.75, 1.5], 57)
      : this.craft.shot([0, 5, 11.6], [0, 1.45, 0.8], 41);
  }
  dispose() {
    this.#dead = true;
    this.#view?.dispose();
    for (const m of this.#marks) m.dispose();
    this.craft.dispose();
  }
}
/** Where the pots stand, and the circle that calls one in. */
export const NIGHTS = { ground: GROUND, line: CALLS, pads: PADS } as const;
