import * as T from "three";
import { Circles, RADIUS } from "../../street/circles";
import { lettering } from "../../street/marks";
import { Board } from "../../yard/signs";
import { sign } from "./paint";

/** What one can choose: a circle on the ground that one walks into. */
export interface Choice {
  /** What is written in the circle, or drawn in it. */
  text?: string;
  draw?(c: CanvasRenderingContext2D, size: number): void;
  /** A few words under it. */
  under?: string;
  /** It was chosen, and isn't it. */
  off?: boolean;
}
/** Where a circle lies, and how high the ground is there, such as on a bridge. */
export type Place = readonly [x: number, z: number, y?: number];
/** How much larger than a usual circle they are, when nothing else is said. */
const BIG = 1.3;

/** A row of circles to choose from. There are always as many of them as the most that are ever shown, so nothing is built later. */
export class Choices {
  readonly group = new T.Group();
  readonly #circles: Circles;
  readonly #boards: { inside: Board; under: Board }[];
  #all: readonly Choice[] = [];
  #at: readonly Place[] = [];
  #big = BIG;
  #turn = 0;
  #time = 0;
  #here = -1;

  constructor(most: number, color: string) {
    this.#circles = new Circles(
      { inked: false, line: "#fffaf0", fill: ["#1d6f78"], wear: 0.25 },
      color,
      most,
      false,
    );
    this.group.add(this.#circles.group);
    this.#boards = Array.from({ length: most }, (_, i) => {
      const inside = new Board(384, 384, 2);
      const under = new Board(512, 128, 2);
      for (const { mesh } of [inside, under]) {
        mesh.rotation.x = -Math.PI / 2;
        mesh.material.polygonOffset = true;
        mesh.material.polygonOffsetFactor = -4;
        mesh.material.polygonOffsetUnits = -4;
        this.group.add(mesh);
      }
      this.#circles.show(i, false, true);
      return { inside, under };
    });
  }
  /** The circle that somebody stands in, or -1. */
  get here() {
    return this.#here;
  }
  get shown() {
    return this.#all.length > 0;
  }
  /** Nothing is drawn again that is there already. `turn`: from which side one reads them, as an angle. */
  show(all: readonly Choice[], at: readonly Place[], big = BIG, turn = 0) {
    if (all === this.#all) return;
    const old = this.#all;
    this.#all = all;
    if (all.length) {
      this.#at = at;
      this.#big = big;
      this.#turn = turn;
    }
    if (!old.length) this.#time = 0;
    this.#boards.forEach(({ inside, under }, i) => {
      const one = all[i];
      this.#circles.show(i, !!one);
      this.#circles.shut(i, !!one?.off);
      if (!one) return;
      const [x, z] = at[i] ?? [0, 0];
      this.#circles.place(i, x, z);
      const was = old[i];
      if (was?.text === one.text && was?.under === one.under && was?.draw === one.draw) return;
      inside.draw((c, w, h) => {
        if (one.draw) return one.draw(c, w);
        if (!one.text) return;
        c.direction = /[֐-׿]/.test(one.text) ? "rtl" : "ltr";
        c.textAlign = "center";
        c.textBaseline = "middle";
        c.fillStyle = "#fffaf0";
        let size = one.text.length > 2 ? 132 : 190;
        c.font = `800 ${size}px ${sign.font}`;
        const wide = c.measureText(one.text).width;
        if (wide > w * 0.8) size *= (w * 0.8) / wide;
        c.font = `800 ${size}px ${sign.font}`;
        // In the near half, so whoever stands there doesn't hide it.
        c.fillText(one.text, w / 2, h * 0.6);
      });
      under.draw((c, w, h) => {
        if (!one.under) return;
        c.direction = "rtl";
        lettering(c, one.under, [w / 2, h / 2, w, h], h * 0.5, sign, 800);
      });
    });
  }
  /** `tilt`: how steeply one looks at the ground, so that words that lie on it read as if they stood. */
  step(dt: number, [x, z]: readonly [x: number, z: number], tilt: number, calm: boolean) {
    this.#time += dt;
    const reach = RADIUS * this.#big + 0.25;
    this.#here = this.#all.findIndex((c, i) => {
      const [a, b] = this.#at[i] ?? [0, 0];
      return !c.off && Math.hypot(x - a, z - b) < reach;
    });
    const long = Math.min(1.6, 1 / Math.max(0.35, Math.sin(tilt)));
    this.#circles.step(dt, this.#here, calm);
    this.#boards.forEach(({ inside, under }, i) => {
      const seen = this.#circles.seen(i);
      const k = calm ? 1 : Math.min(1, Math.max(0, (this.#time - i * 0.14) / 0.45));
      const come = Math.max(0.001, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
      const up = calm ? 0 : Math.sin(Math.PI * k) * 0.5;
      const [a, b, floor = 0] = this.#at[i] ?? [0, 0];
      this.#circles.jump(i, up + floor, this.#big * come);
      const size = 1.9 * this.#big * come;
      const off = this.#all[i]?.off ? 0.45 : 1;
      inside.mesh.visible = under.mesh.visible = seen > 0.01;
      inside.mesh.position.set(a, 0.03 + up + floor, b);
      inside.mesh.scale.set(size, size, 1);
      inside.mesh.material.opacity = seen * off;
      const high = 0.95 * Math.min(1, this.#big) * long;
      const near = RADIUS * this.#big + 0.12 + high / 2;
      under.mesh.position.set(
        a + Math.sin(this.#turn) * near,
        0.031 + floor,
        b + Math.cos(this.#turn) * near,
      );
      inside.mesh.rotation.z = under.mesh.rotation.z = this.#turn;
      under.mesh.scale.set(high / long, high, 1);
      under.mesh.material.opacity = seen * k * off;
    });
  }
  /** The middle of the circle that is pointed at. */
  tap([x, z]: readonly [x: number, z: number]): [x: number, z: number] | null {
    const i = this.#all.findIndex((c, n) => {
      const [a, b] = this.#at[n] ?? [0, 0];
      return !c.off && Math.hypot(x - a, z - b) < RADIUS * this.#big + 0.5;
    });
    const at = this.#at[i];
    return at ? [at[0], at[1]] : null;
  }
  dispose() {
    this.#circles.dispose();
    for (const { inside, under } of this.#boards) for (const b of [inside, under]) b.dispose();
  }
}

/** The name of what one can do somewhere, over it. It is read from afar, and goes away when one is there. */
export class Name {
  readonly mesh: T.Mesh;
  readonly #board: Board;
  readonly #high: number;
  constructor(text: string, [x, y, z]: readonly [x: number, y: number, z: number], high = 0.9) {
    this.#board = new Board(1024, 160, 30);
    this.#high = high;
    this.#board.draw((c, w, h) => {
      c.direction = "rtl";
      lettering(c, text, [w / 2, h / 2, w, h], h * 0.52, sign, 800);
    });
    this.mesh = this.#board.mesh;
    this.mesh.position.set(x, y, z);
  }
  /** `much`: how much of it is seen, from 0 to 1. */
  step(much: number, cam: T.PerspectiveCamera) {
    const { mesh } = this;
    mesh.visible = much > 0.01;
    this.#board.mesh.material.opacity = much;
    mesh.quaternion.copy(cam.quaternion);
    // Nearly as big from afar as from close by.
    const far = mesh.position.distanceTo(cam.position);
    mesh.scale.setScalar(this.#high * Math.min(2.4, Math.max(0.7, far / 14)));
  }
  dispose() {
    this.#board.dispose();
  }
}
