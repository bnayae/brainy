import * as T from "three";
import { glassMolecules, type Molecule } from "../town/lab/glass";
import { type Letters, NameSet } from "../town/lab/names";
import type { Live, Stage } from "../town/live";
import { drop } from "./drop";
import { type Hour, hour, Land } from "./land";
import { loop } from "./loop";
import { Plates } from "./rings";
import { type Box, Cloud, ease, falling, mix, wind } from "./sky";

type Point = [x: number, y: number, z: number];
/** Where things are in the sky. A tall picture sees less to the sides, so there the cloud is smaller and nearer to the middle. */
interface Layout {
  sea: { at: Point; wide: number };
  hill: { at: Point; wide: number };
  /** Where the wind comes from, how long its lines are, and how far apart. */
  wind: { from: Point; long: number; apart: number };
  way: Point[];
  /** Where the drop falls in the field: whoever plays never stands before it. */
  fell: Point;
}
const down: Point[] = [
  [7, 3.4, -42],
  [0.5, 0.7, -29],
  [-2.1, -0.35, -19],
  [-2.4, -0.45, -12.5],
  [-3.4, -0.5, -9.2],
  [-6.4, -0.5, -9.6],
  [-9.8, -0.6, -11.2],
];
const layouts: Record<"wide" | "tall", Layout> = {
  wide: {
    sea: { at: [-19, 16.4, -55], wide: 38 },
    hill: { at: [31, 21.5, -62], wide: 62 },
    wind: { from: [-34, 16.4, -48], long: 30, apart: 7.4 },
    fell: [3.1, -0.18, -4.6],
    way: [
      [-13.5, -0.4, -24],
      [-16.4, 6, -34],
      [-15, 14.5, -48],
      [2, 19.6, -55],
      [24, 17.4, -58],
      [25, 9.6, -52],
      ...down,
    ],
  },
  tall: {
    sea: { at: [-9.6, 16.5, -55], wide: 23 },
    hill: { at: [15, 20.5, -62], wide: 38 },
    wind: { from: [-15, 14.6, -48], long: 20, apart: 6 },
    fell: [1.75, -0.18, -4.6],
    way: [
      [-9.6, -0.4, -24],
      [-13.4, 6, -36],
      [-11.4, 15.6, -50],
      [1, 20.5, -55],
      [14.6, 17.6, -56],
      [15.6, 9.6, -50],
      ...down,
    ],
  },
};
/** Where the sea is warmed. */
export const WARM: Point = [-10.8, -0.7, -19];
/** A plant in the field, from where the drop falls. */
const plant = ([x, , z]: Point): Point => [x + 0.75, 0.02, z - 0.6];
const HIGH = 7.5;

/** What is seen when nothing moves, for whoever comes back to the middle of it. */
export interface Scene {
  vapour: boolean;
  cloud: "sea" | "hill" | null;
  after: boolean;
  way: boolean;
  drop: boolean;
}
interface Move {
  long: number;
  gone: number;
  each(k: number): void;
  done(): void;
}
/** This one is told by its name. */
const LEADS = 3;
/** The water molecules that rise: where over the sea, when, how big, and how fast each turns. */
const CAST = Array.from({ length: 13 }, (_, i) => {
  const r = (k: number) => Math.abs((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1);
  return {
    // The one with the name is over the open sea.
    x: i === LEADS ? -2.6 : (r(1) - 0.5) * 8.5,
    z: (r(2) - 0.5) * 7,
    from: (i * 0.618) % 1,
    size: i === LEADS ? 1.5 : 0.55 + 0.5 * r(3),
    spin: 0.4 + r(4),
    sway: r(5) * 6.3,
  };
});

/** What happens in the bay. It knows nothing about right and wrong: the game says what to show. */
export class Rain implements Live {
  readonly glows: T.Object3D[] = [];
  readonly rings = new Plates();
  readonly now: Hour = hour();
  readonly #o: Stage;
  readonly #land: Land;
  readonly #cloud: Cloud;
  /** Two small white ones that stay over the mountain once it has rained. */
  readonly #rest: Cloud[];
  readonly #rain: ReturnType<typeof falling>;
  readonly #wind: ReturnType<typeof wind>;
  readonly #loop: ReturnType<typeof loop>;
  readonly #drop: ReturnType<typeof drop>;
  readonly #glass: ReturnType<typeof glassMolecules>;
  readonly #names = new NameSet(4);
  readonly #behind: T.DataTexture;
  #layout = layouts.wide;
  /** Where the cloud is between the sea and the mountain, from 0 to 1. */
  #gone = 0;
  #vapour = 0;
  /** How far what hovers over the sea has been lifted up to the cold. */
  #lifted = 0;
  #moves: Move[] = [];
  /** The drop on its way: 1 is a whole one. */
  #fell = { at: new T.Vector3(...layouts.wide.fell), size: 0, flat: 0 };
  #sips: { at: T.Vector3; born: number }[] = [];

  constructor(o: Stage) {
    this.#o = o;
    const { scene, tex, data, calm } = o;
    const { clouds, sheet } = data as unknown as { clouds: Box[]; sheet: number };
    this.#land = new Land(o, this.now);
    const { time } = this.now;
    this.#cloud = new Cloud(tex.cloud, clouds, sheet, time);
    this.#rest = [0, 1].map(() => new Cloud(tex.cloud, clouds, sheet, time));
    this.#rain = falling(time);
    this.#wind = wind(time);
    this.#loop = loop(time);
    this.#loop.u.still.value = calm ? 1 : 0;
    this.#drop = drop();
    // The glass is seen against a bright sky, or its red would turn to purple.
    this.#behind = new T.DataTexture(new Uint8Array([246, 244, 250, 255]), 1, 1);
    this.#behind.needsUpdate = true;
    this.#glass = glassMolecules({ behind: this.#behind, max: 80 });
    this.glows.push(
      this.#land.group,
      this.#cloud.group,
      ...this.#rest.map((c) => c.group),
      this.#rain.mesh,
      this.#wind.mesh,
      this.#loop.dots,
      this.#drop.mesh,
      this.#drop.spot,
      this.#glass.group,
      this.#names.group,
    );
    scene.scene.add(...this.glows);
    this.arrange(false);
  }
  /** The picture is tall, or wide. */
  arrange(tall: boolean) {
    this.#layout = layouts[tall ? "tall" : "wide"];
    this.#loop.put(this.#layout.way);
    const { at, wide } = this.#layout.hill;
    this.#rest.forEach((c, i) => {
      c.at.set(at[0] + (i ? 0.28 : -0.3) * wide, at[1] + (i ? 1.6 : -1.4), at[2] - 3);
      c.size = wide * (i ? 0.2 : 0.3);
    });
  }

  // ---- What the game asks for. Each of them is over when it was seen

  /** At once, without any motion. */
  set({ vapour, cloud, after, way, drop: fell }: Scene) {
    this.halt();
    const { now } = this;
    this.#vapour = vapour ? 1 : 0;
    this.#lifted = 0;
    this.#cloud.grown = cloud ? 1 : 0;
    this.#cloud.storm = this.#cloud.thin = 0;
    this.#gone = cloud === "hill" ? 1 : 0;
    now.warm.value = vapour && !cloud ? 0.5 : 0;
    now.stream.value = now.river.value = now.soaked.value = now.green.value = after ? 1 : 0;
    now.shade.value.w = 0;
    this.#rain.u.much.value = 0;
    for (const c of this.#rest) c.grown = after ? 1 : 0;
    this.#loop.u.seen.value = way ? 1 : 0;
    this.#fell.size = fell ? 1 : 0;
    this.#fell.at.set(...this.#layout.fell);
    this.#fell.flat = 0;
    this.#drop.wet.value = fell ? 1 : 0;
  }
  /** From what is seen now to another beginning, without a cut: the field dries, or a cloud is over the sea again. */
  async to(next: Scene) {
    this.halt();
    const { now } = this;
    const cloud = this.#cloud;
    const { seen } = this.#loop.u;
    const grow = next.cloud ? 1 : 0;
    const was = {
      vapour: this.#vapour,
      grown: cloud.grown,
      storm: cloud.storm,
      seen: seen.value,
      warm: now.warm.value,
      size: this.#fell.size,
      wet: this.#drop.wet.value,
      rest: this.#rest[0]?.grown ?? 0,
      after: [now.stream, now.river, now.soaked, now.green].map((u) => ({ u, v: u.value })),
    };
    this.#rain.u.much.value = 0;
    if (!cloud.grown) this.#gone = next.cloud === "hill" ? 1 : 0;
    await this.#move(1.6, (k) => {
      const e = ease(0, 1, k);
      this.#vapour = mix(was.vapour, next.vapour ? 1 : 0, e);
      cloud.grown = mix(was.grown, grow, e);
      cloud.storm = mix(was.storm, 0, e);
      seen.value = mix(was.seen, next.way ? 1 : 0, Math.min(1, k * 2));
      now.warm.value = mix(was.warm, next.vapour ? 0.5 : 0, e);
      this.#fell.size = mix(was.size, next.drop ? 1 : 0, Math.min(1, k * 3));
      this.#drop.wet.value = mix(was.wet, next.drop ? 1 : 0, e);
      for (const c of this.#rest) c.grown = mix(was.rest, next.after ? 1 : 0, e);
      for (const { u, v } of was.after) u.value = mix(v, next.after ? 1 : 0, e);
    });
    this.set(next);
  }
  /** Whatever was being shown is over at once, for whoever walks away in the middle of it. */
  halt() {
    this.#moves = [];
    this.#sips = [];
    this.#wind.u.run.value = 0;
    this.now.gust.value = 0;
  }
  /** The sun warms the sea, and water goes up that nobody sees: molecules. `more`: some rises already. */
  async heat() {
    const { warm } = this.now;
    const [w, v] = [warm.value, this.#vapour];
    await this.#move(2.6, (k) => {
      warm.value = mix(w, 1, ease(0, 0.4, k));
      this.#vapour = mix(v, 1, ease(0.15, 1, k));
    });
    void this.#move(2.5, (k) => {
      warm.value = mix(1, 0.5, k);
    });
  }
  /** Up to where it is cold. With enough water in the air there is a cloud, and with too little one that won't last. */
  async lift(enough: boolean) {
    const cloud = this.#cloud;
    if (!enough) {
      cloud.thin = 1;
      this.#gone = 0;
      await this.#move(1.7, (k) => {
        cloud.grown = 0.72 * ease(0, 1, k);
      });
      await this.#move(1.9, (k) => {
        cloud.grown = 0.72 * (1 - ease(0.2, 1, k));
      });
      cloud.thin = 0;
      return;
    }
    const { warm } = this.now;
    const [w, g] = [warm.value, cloud.grown];
    this.#gone = 0;
    await this.#move(3.6, (k) => {
      this.#lifted = k;
      cloud.grown = mix(g, 1, ease(0.3, 1, k));
      warm.value = w * (1 - k);
    });
    this.#vapour = 0;
    this.#lifted = 0;
  }
  /** The wind. What it finds over the sea it takes along to the mountain. */
  async blow(cloud: boolean) {
    const { run, from, reach } = this.#wind.u;
    const { gust } = this.now;
    const { wind: w } = this.#layout;
    from.value.set(...w.from);
    reach.value.set(w.long, w.apart);
    // With nothing to carry it only goes through what grows.
    if (!cloud) {
      from.value.set(-9, 4.2, -15);
      reach.value.set(17, 3);
    }
    const sways = (k: number) => {
      gust.value = Math.sin(Math.min(1, k * 1.25) * Math.PI);
    };
    if (!cloud)
      return this.#move(2.6, (k) => {
        run.value = k;
        sways(k);
      });
    const g = this.#gone;
    await this.#move(4.2, (k) => {
      run.value = (k * 1.5) % 1;
      sways(k);
      this.#gone = mix(g, 1, ease(0.05, 1, k));
      this.#cloud.storm = ease(0.35, 1, k);
    });
    run.value = 0;
  }
  /** It gets colder, and the cloud rains where it is: into the sea. */
  async pour() {
    const cloud = this.#cloud;
    const { much } = this.#rain.u;
    await this.#move(1.4, (k) => {
      cloud.storm = 0.75 * ease(0, 1, k);
    });
    await this.#move(2.8, (k) => {
      much.value = 0.9 * Math.sin(Math.min(1, k * 1.15) * Math.PI);
      cloud.grown = mix(1, 0.72, k);
      cloud.storm = 0.75 * (1 - ease(0.7, 1, k));
    });
    much.value = 0;
    await this.#move(0.9, (k) => {
      cloud.grown = mix(0.72, 1, k);
    });
  }
  /** It rains on the mountain and the field. The river comes down, the field turns green, and the water is back in the sea. */
  async rain() {
    const { stream, river, soaked, green } = this.now;
    const { much } = this.#rain.u;
    const cloud = this.#cloud;
    const [v, w] = [this.#vapour, this.now.warm.value];
    cloud.storm = 1;
    await this.#move(3.4, (k) => {
      this.#vapour = v * (1 - k);
      this.now.warm.value = w * (1 - k);
      much.value = ease(0, 0.25, k);
      soaked.value = Math.max(soaked.value, ease(0.1, 1, k));
      stream.value = Math.max(stream.value, ease(0.15, 1, k));
    });
    await this.#move(4, (k) => {
      much.value = 1 - ease(0.45, 0.9, k);
      river.value = Math.max(river.value, ease(0, 0.85, k));
      green.value = Math.max(green.value, ease(0.3, 1, k));
      cloud.storm = 1 - ease(0.5, 1, k);
      cloud.grown = 1 - ease(0.62, 1, k);
      for (const c of this.#rest) c.grown = ease(0.6, 1, k);
    });
    cloud.grown = cloud.storm = 0;
    this.#gone = 0;
  }
  /** The whole way of the water lights up. */
  way() {
    const { seen } = this.#loop.u;
    return this.#move(2.4, (k) => {
      seen.value = ease(0, 1, k);
    });
  }
  /** One big drop falls into the field. */
  async fall() {
    const [x, y, z] = this.#layout.fell;
    const d = this.#fell;
    this.#loop.u.seen.value = 0;
    await this.#move(1.1, (k) => {
      d.size = ease(0, 0.2, k);
      d.at.set(x, mix(y + 5.5, y, k * k), z);
    });
    void this.#splash();
    await this.#move(0.6, (k) => {
      d.flat = Math.sin(k * Math.PI * 2) * (1 - k) * 0.5;
      this.#drop.wet.value = Math.max(this.#drop.wet.value, k);
    });
    d.flat = 0;
  }
  #splash() {
    const { ring } = this.#drop;
    return this.#move(0.9, (k) => {
      ring.value = k < 1 ? k : 0;
    });
  }
  /** Where it goes on to. */
  async follow(where: "river" | "ground" | "plant") {
    const d = this.#fell;
    const [x, y, z] = this.#layout.fell;
    const grows = plant(this.#layout.fell);
    if (where === "ground") {
      await this.#move(2.2, (k) => {
        d.at.y = y - ease(0.1, 1, k) * 0.62;
        d.flat = 0.35 * ease(0, 0.4, k);
        d.size = 1 - ease(0.72, 1, k);
      });
    } else {
      const way = new T.CatmullRomCurve3(
        (where === "river"
          ? [
              [x, y, z],
              [0.3, -0.05, -5.2],
              [-1.2, 0.1, -5.9],
              [-2.4, -0.55, -6.8],
              [-4.2, -0.6, -8.4],
              [-7.2, -0.7, -10],
              [-11.5, -0.75, -13],
            ]
          : [
              [x, y, z],
              [2.1, y - 0.05, -4.9],
              [grows[0], y, grows[2]],
              [grows[0], grows[1] + 0.35, grows[2]],
            ]
        ).map((p) => new T.Vector3(...(p as Point))),
      );
      const at = new T.Vector3();
      await this.#move(where === "river" ? 3.4 : 1.8, (k) => {
        way.getPointAt(ease(0, 1, k), at);
        if (where === "river") at.y += 0.05 * Math.sin(k * 26) * ease(0.3, 0.4, k);
        d.at.copy(at);
        d.size =
          where === "river" ? 1 - 0.3 * k - 0.7 * ease(0.92, 1, k) : mix(1, 0.3, k) * (1 - ease(0.93, 1, k));
      });
      // From its leaves the water goes back into the air.
      if (where === "plant") {
        this.#sips = Array.from({ length: 5 }, (_, i) => ({
          at: new T.Vector3(
            grows[0] + Math.sin(i * 2.4) * 0.35,
            grows[1] + 0.35,
            grows[2] + Math.cos(i * 2.4) * 0.25,
          ),
          born: i * 0.11,
        }));
        await this.#move(2.6, (k) => {
          this.#up = k;
        });
        this.#sips = [];
      }
    }
    d.size = 0;
  }
  #up = 0;
  /** Another drop is there, at the same spot. */
  again() {
    const d = this.#fell;
    d.at.set(...this.#layout.fell);
    d.flat = 0;
    return this.#move(0.5, (k) => {
      d.size = ease(0, 1, k);
    });
  }

  // ---- Every moment

  step(
    dt: number,
    eye: T.Vector3,
    camera: T.PerspectiveCamera,
    [w, h, pixels]: readonly [number, number, number],
  ) {
    const { calm } = this.#o;
    const { time, shade } = this.now;
    if (!calm) time.value += dt;
    for (const m of [...this.#moves]) {
      m.gone += dt;
      const k = calm ? 1 : Math.min(1, m.gone / m.long);
      m.each(k);
      // Less motion: one sees how it ends, and has time to look.
      if (m.gone < (calm ? Math.min(0.9, m.long) : m.long)) continue;
      this.#moves.splice(this.#moves.indexOf(m), 1);
      m.done();
    }
    const { sea, hill } = this.#layout;
    const cloud = this.#cloud;
    const go = this.#gone;
    const drift = calm ? 0 : Math.sin(time.value * 0.21) * 0.5;
    cloud.at.set(...(sea.at.map((v, i) => mix(v, hill.at[i] ?? v, go)) as Point));
    cloud.at.x += drift;
    cloud.size = mix(sea.wide, hill.wide, go) * (cloud.thin ? 0.72 : 1);
    cloud.step(eye);
    for (const c of this.#rest) c.step(eye);
    // Its shade goes along on the ground.
    shade.value.set(mix(-14, 13, go), mix(-30, -24, go), 46, cloud.storm * 0.9);
    const { at, size, much } = this.#rain.u;
    this.#rain.mesh.visible = much.value > 0;
    size.value.set(mix(sea.wide * 0.66, 46, go), cloud.at.y - 1 - cloud.size * 0.06, mix(10, 52, go));
    at.value.set(mix(cloud.at.x, 17, go), -1, mix(cloud.at.z, -33, go));
    // From wherever one looks it begins under the cloud, also what falls much nearer.
    this.#rain.u.up.value = (cloud.at.y - cloud.size * 0.05 - eye.y) / (eye.z - cloud.at.z);
    this.#wind.mesh.visible = this.#wind.u.run.value > 0;
    this.#loop.dots.visible = this.#loop.u.seen.value > 0;
    this.#loop.u.high.value = Math.min(w, h * 1.1) * pixels * (w < h ? 1.55 : 1.9);
    const lead = this.#molecules(camera, w * pixels, h * pixels);
    this.#falls(time.value);
    this.#names.step(dt, this.#letters(lead), camera, h, calm);
  }
  #falls(t: number) {
    const { mesh, u, spot, wet, ring } = this.#drop;
    const { at, size, flat } = this.#fell;
    mesh.visible = size > 0.01;
    spot.visible = wet.value > 0 || ring.value > 0;
    const [x, y, z] = this.#layout.fell;
    spot.position.set(x, y - 0.05, z);
    spot.scale.setScalar(0.85);
    if (!mesh.visible) return;
    const beat = this.#o.calm ? 0 : Math.sin(t * 2.3) * 0.022;
    const s = 0.245 * size;
    mesh.scale.set(s * (1 + flat * 0.5 - beat), s * (1 - flat * 0.6 + beat), s * (1 + flat * 0.5 - beat));
    mesh.position.set(at.x, at.y + s * 1.15, at.z);
    u.show.value = Math.min(1, size * 2);
  }
  /** What is water now, in letters: where it is at this moment, and never at all the places at once. */
  #letters(lead: T.Vector3 | null): Letters[] {
    const all: Letters[] = [];
    const { stream, river, green } = this.now;
    const cloud = this.#cloud;
    const fell = this.#fell;
    const { much } = this.#rain.u;
    if (lead) all.push({ key: "vapour", name: "water", at: lead, far: 1.5 });
    // The salt stays in the sea.
    if (this.#vapour > 0 && !this.#lifted)
      all.push({
        key: "sea",
        name: "H2O + NaCl",
        at: new T.Vector3(WARM[0] - (this.#layout === layouts.tall ? 0 : 3), WARM[1], WARM[2] + 5),
        over: 0,
        high: 13,
      });
    if (cloud.grown > 0.6 && !cloud.thin)
      all.push({ key: "cloud", name: "water", at: cloud.at.clone(), over: 0 });
    // While the river comes down, and not afterwards: then it is a part of the view.
    if (much.value > 0 && Math.max(stream.value, river.value) > 0.3 && green.value < 0.98)
      all.push({ key: "river", name: "water", at: new T.Vector3(...(down[3] as Point)), over: 0.6 });
    if (fell.size > 0.5) all.push({ key: "drop", name: "water", at: fell.at.clone(), far: 0.3, up: 0.75 });
    return all;
  }
  /** Says where the one is that has a name, as long as it does. */
  #molecules(camera: T.PerspectiveCamera, w: number, h: number): T.Vector3 | null {
    const list: Molecule[] = [];
    const t = this.now.time.value;
    const { sea } = this.#layout;
    let lead: T.Vector3 | null = null;
    let told = 0;
    if (this.#vapour > 0)
      CAST.forEach((m, i) => {
        const way = (m.from + t * 0.055) % 1;
        const at = new T.Vector3(
          WARM[0] + m.x + Math.sin(t * 0.6 + m.sway) * 0.4,
          WARM[1] + way * HIGH,
          WARM[2] + m.z,
        );
        let show =
          ease(0, 0.12, way) *
          (1 - ease(0.82, 1, way)) *
          ease((i / CAST.length) * 0.7, (i / CAST.length) * 0.7 + 0.3, this.#vapour);
        let size = m.size;
        if (this.#lifted > 0) {
          const k = ease(0.03 * i, 0.55 + 0.03 * i, this.#lifted);
          at.lerp(new T.Vector3(sea.at[0] + m.x * 0.8, sea.at[1] - 1.2, sea.at[2]), k * k * (1.5 - 0.5 * k));
          show = mix(show, 1, ease(0, 0.2, k)) * (1 - ease(0.8, 1, k));
          size *= 1 + 0.9 * k;
        }
        list.push({
          shape: "water",
          at,
          turn: new T.Quaternion().setFromEuler(
            new T.Euler(
              0.3 * Math.sin(t * m.spin),
              0.5 * Math.sin(t * 0.7 * m.spin + m.sway),
              Math.sin(t * 0.5 * m.spin + m.sway) * 0.6,
            ),
          ),
          size,
          show: show * 0.95,
          blur: 0.1,
          deep: 0,
          light: 0.3,
        });
        if (i === LEADS) {
          lead = at;
          told = show * (1 - ease(0, 0.15, this.#lifted));
        }
      });
    for (const { at, born } of this.#sips) {
      const k = Math.min(1, Math.max(0, (this.#up - born) / 0.5));
      list.push({
        shape: "water",
        at: at.clone().setY(at.y + k * 2.4),
        turn: new T.Quaternion().setFromEuler(new T.Euler(0, k * 2, k * 1.4 + born * 9)),
        size: 0.2,
        show: ease(0, 0.2, k) * (1 - ease(0.7, 1, k)),
        blur: 0.05,
        deep: 0,
        light: 0.3,
      });
    }
    this.#glass.group.visible = list.length > 0;
    if (list.length) this.#glass.set(list, [], camera, w, h);
    return told > 0.5 ? lead : null;
  }
  #move(long: number, each: (k: number) => void): Promise<void> {
    return new Promise((done) => {
      this.#moves.push({ long, gone: 0, each, done });
    });
  }

  dispose() {
    this.#land.dispose();
    for (const c of [this.#cloud, ...this.#rest]) c.dispose();
    this.#behind.dispose();
    this.#names.dispose();
    this.rings.dispose();
  }
}
