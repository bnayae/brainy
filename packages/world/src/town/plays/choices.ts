import { asking, dir } from "@brainy/language";
import * as T from "three";
import { Circles, RADIUS } from "../../street/circles";
import { inside } from "../../street/inside";
import { lettering } from "../../street/marks";
import { Board } from "../../yard/signs";
import { ON_GROUND } from "../reflected";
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
/** Where a circle lies, and how high the ground is there when it isn't the floor of the street. */
export type Place = readonly [x: number, z: number, y?: number];
/** How much larger than a usual circle they are, when nothing else is said. */
const BIG = 1.3;

/** Words that would be smaller than so much of their usual size go on in a second line. */
const SMALL = 0.8;
/** The same words in two lines that are about as long. */
const halved = (text: string): string[] => {
  const words = text.split(" ");
  const cuts = words.slice(1).map((_, i) => [words.slice(0, i + 1).join(" "), words.slice(i + 1).join(" ")]);
  const long = (lines: string[]) => Math.max(...lines.map((l) => l.length));
  return cuts.sort((a, b) => long(a) - long(b))[0] ?? [text];
};

/** A row of circles to choose from. There are always as many of them as the most that are ever shown, so nothing is built later. */
export class Choices {
  readonly group = new T.Group();
  readonly #circles: Circles;
  /** `full`: whether anything is written in it, and under it. What is empty isn't drawn. */
  readonly #boards: { inside: Board; under: Board; full: [inside: boolean, under: boolean] }[];
  #all: readonly Choice[] = [];
  #at: readonly Place[] = [];
  #big = BIG;
  /** How wide the words may be, and how much larger than usual. */
  #fits: readonly [room: number, most: number] = [1, 1];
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
    this.#circles.lies(ON_GROUND);
    this.group.add(this.#circles.group);
    this.#boards = Array.from({ length: most }, (_, i) => {
      const inside = new Board(384, 384, 2);
      // Room for two lines. What is short stays on the first.
      const under = new Board(512, 256, 2);
      for (const { mesh } of [inside, under]) {
        mesh.rotation.x = -Math.PI / 2;
        mesh.layers.set(ON_GROUND);
        mesh.material.polygonOffset = true;
        mesh.material.polygonOffsetFactor = -4;
        mesh.material.polygonOffsetUnits = -4;
        this.group.add(mesh);
      }
      this.#circles.show(i, false, true);
      return { inside, under, full: [false, false] };
    });
  }
  /** The circle that somebody stands in, or -1. */
  get here() {
    return this.#here;
  }
  /** From a circle to the board of its words, which has room around them. Less, where a control lies right below. */
  gap = 0.12;
  /** How wide the longest words may be, against the circle. More, where the circles lie far enough apart. */
  broad = 1.4;
  /** How far the words are stretched away from a low camera, which would flatten them. */
  tall = 1.6;
  /** Where the camera looks low over the circles: large words right at their circles, so that no control lies over them. */
  low() {
    this.gap = -0.1;
    this.broad = 1.68;
    this.tall = 2.5;
    return this;
  }
  /**
   * Upright there is room below the circles, so long words go on in a second line. On its side there is none, and they
   * may be wider instead.
   */
  #upright = false;
  set upright(upright: boolean) {
    if (upright === this.#upright) return;
    this.#upright = upright;
    this.#all.forEach((one, i) => void this.#words(i, one));
  }
  get shown() {
    return this.#all.length > 0;
  }
  /**
   * This one goes on calling whoever isn't there yet. -1: none does. Where the answers lie there already, all of them call
   * together, because a single one would look like the one that is meant.
   */
  set calls(i: number | "all") {
    this.#circles.all = i === "all";
    this.#circles.next = i === "all" ? -1 : i;
  }
  /**
   * Nothing is drawn again that is there already. `turn`: from which side one looks at them, as the camera of the
   * street counts it, so that words on the ground stand upright for whoever looks.
   */
  show(all: readonly Choice[], at: readonly Place[], big = BIG, turn = 0, room = this.broad * big, most = 1) {
    if (all === this.#all) return;
    const old = this.#all;
    this.#all = all;
    if (all.length) {
      this.#turn = this.group.rotation.y = turn;
      this.#at = at.map((p) => [...this.#inside(p), p[2] ?? 0]);
      this.#big = big;
      this.#fits = [room, most];
    }
    if (!old.length) this.#time = 0;
    this.#boards.forEach((board, i) => {
      const { inside } = board;
      const one = all[i];
      this.#circles.show(i, !!one);
      this.#circles.shut(i, !!one?.off);
      if (!one) return;
      board.full = [!!(one.text || one.draw), !!one.under];
      const [x, z] = this.#at[i] ?? [0, 0];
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
      this.#words(i, one);
    });
  }
  /** What is written under one of them. */
  #words(i: number, one: Choice) {
    const all = this.#all;
    const [room, most] = this.#fits;
    this.#boards[i]?.under.draw((c, w, h) => {
      if (!one.under) return;
      c.direction = dir;
      const line = h / 2;
      // No wider than there is room for, or the words of two of them meet.
      c.font = `800 ${line * 0.5}px ${sign.font}`;
      // All of them are as large, or the shortest one looks like the one that is meant.
      const fitOf = (lines: readonly string[]) =>
        Math.min(most, room / Math.max(...lines.map((t) => (c.measureText(t).width / line) * 0.95)));
      const every = all.map((o) => o.under ?? "");
      const whole = fitOf(every);
      // Nearer to the camera they look larger, and must not leave the picture. Latin words are longer and reach its edge.
      const split = fitOf(every.flatMap(halved)) * (dir === "ltr" ? 0.76 : 0.86);
      // Small words are hard to read on a phone, so they rather go on in a second line.
      const two = this.#upright && whole < SMALL && split > whole * 1.15;
      (two ? halved(one.under) : [one.under]).forEach((text, k) => {
        const size = line * 0.5 * (two ? split : whole);
        // The shade is only as wide as the words, or it would lie over the end of the words beside them.
        c.font = `800 ${size}px ${sign.font}`;
        const wide = Math.min(w, c.measureText(text).width + line * 0.5);
        // The second line comes right under the first.
        lettering(c, text, [w / 2, line / 2 + k * size * 1.16, wide, line], size, sign, 800, two ? 0.6 : 0.8);
      });
    });
  }
  /** A point of the street, as it is for whoever looks from that side. */
  #inside([x, z]: Place): [x: number, z: number] {
    const [c, s] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    return [x * c - z * s, x * s + z * c];
  }
  /** Small circles lie so close that one may be near two of them. */
  #nearest(x: number, z: number, reach: number, held = -1) {
    const far = this.#all.map((c, i) => {
      const [a, b] = this.#at[i] ?? [0, 0];
      return c.off ? Number.POSITIVE_INFINITY : Math.hypot(x - a, z - b);
    });
    return inside(far, reach, held);
  }
  /** `tilt`: how steeply one looks at the ground, so that words that lie on it read as if they stood. */
  step(dt: number, where: readonly [x: number, z: number], tilt: number, calm: boolean) {
    const [x, z] = this.#inside(where);
    this.#time += dt;
    const reach = RADIUS * this.#big + 0.25;
    this.#here = this.#nearest(x, z, reach, this.#here);
    const long = Math.min(this.tall, 1 / Math.max(0.35, Math.sin(tilt)));
    this.#circles.step(dt, this.#here, calm);
    this.#boards.forEach(({ inside, under, full }, i) => {
      const seen = this.#circles.seen(i);
      const k = calm ? 1 : Math.min(1, Math.max(0, (this.#time - i * 0.14) / 0.45));
      const come = Math.max(0.001, 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2);
      const up = calm ? 0 : Math.sin(Math.PI * k) * 0.5;
      const [a, b, floor = 0] = this.#at[i] ?? [0, 0];
      this.#circles.jump(i, up + floor, this.#big * come);
      const size = 1.9 * this.#big * come;
      const off = this.#all[i]?.off ? 0.45 : 1;
      inside.mesh.visible = seen > 0.01 && full[0];
      under.mesh.visible = seen > 0.01 && full[1];
      inside.mesh.position.set(a, 0.03 + up + floor, b);
      inside.mesh.scale.set(size, size, 1);
      inside.mesh.material.opacity = seen * off;
      const high = 1.9 * long;
      under.mesh.position.set(a, 0.031 + floor, b + RADIUS * this.#big + this.gap + high / 2);
      under.mesh.scale.set(1.9, high, 1);
      under.mesh.material.opacity = seen * k * off;
    });
  }
  /** The middle of the circle that is pointed at. */
  tap(where: readonly [x: number, z: number]): [x: number, z: number] | null {
    const [x, z] = this.#inside(where);
    const at = this.#at[this.#nearest(x, z, RADIUS * this.#big + 0.5)];
    if (!at) return null;
    const [c, s] = [Math.cos(this.#turn), Math.sin(this.#turn)];
    return [at[0] * c + at[1] * s, at[1] * c - at[0] * s];
  }
  dispose() {
    this.#circles.dispose();
    for (const { inside, under } of this.#boards) for (const b of [inside, under]) b.dispose();
  }
}

const seen = new T.Vector3();
/** How high words may stand, as a part of the half of the picture above its middle. */
const UNDER = 0.8;
/** Words that stand in the street and always look at the camera, as big from afar as from close by. */
class Words {
  readonly mesh: T.Mesh;
  protected readonly board: Board;
  #text = "";
  readonly #high: number;
  /** How wide the words are next to their height. */
  #wide = 1;
  constructor(high: number) {
    this.board = new Board(1024, 160, 30);
    this.#high = high;
    this.mesh = this.board.mesh;
  }
  write(text: string) {
    if (text === this.#text) return;
    this.#text = text;
    this.board.draw((c, w, h) => {
      c.direction = /[֐-׿]/.test(text) ? "rtl" : "ltr";
      c.font = `800 ${h * 0.52}px ${sign.font}`;
      const wide = c.measureText(text).width;
      // All of it is on the board, however long it is.
      const fits = Math.min(1, (w * 0.94) / wide);
      this.#wide = (wide * fits) / h;
      // The shade is as wide as the words, or a short number would lie on a dark bar.
      const shade = Math.min(w, (this.#wide + 1.1) * h);
      lettering(c, text, [w / 2, h / 2, shade, h], h * 0.52 * fits, sign, 800, 0.8);
    });
  }
  /** `much`: how much of them is seen, from 0 to 1. `stays`: "in" keeps them inside the picture, and "whole" hides them when its top would cut them. */
  protected turn(at: T.Vector3, much: number, cam: T.PerspectiveCamera, stays: "in" | "whole" | null) {
    const { mesh } = this;
    mesh.visible = much > 0.01;
    if (!mesh.visible) return;
    this.board.mesh.material.opacity = much;
    mesh.quaternion.copy(cam.quaternion);
    const far = at.distanceTo(cam.position);
    const size = this.#high * Math.min(2.4, Math.max(0.5, far / 14));
    mesh.scale.setScalar(size);
    mesh.position.copy(at);
    if (!stays && !asking.down) return;
    seen.copy(at).applyMatrix4(cam.matrixWorldInverse);
    const half = -seen.z * Math.tan((cam.fov * Math.PI) / 360);
    const room = half * cam.aspect - (this.#wide / 2 + 0.25) * size;
    // The top belongs to the map, the name of the place and the settings.
    const wide = (this.#wide / 2) * size;
    const on = (share: number) => (2 * share - 1) * half * cam.aspect;
    const asked = asking.down && seen.x + wide > on(asking.from) && seen.x - wide < on(asking.to);
    const above = half * (asked ? Math.min(UNDER, 1 - 2 * asking.down) : UNDER) - size / 2;
    if (!stays && !asked) return;
    if (stays !== "in") {
      mesh.visible = seen.y <= above;
      return;
    }
    if (seen.z > -1 || (Math.abs(seen.x) <= room && seen.y <= above)) return;
    // Right beside whoever stands close there is no room for all of them, and half a word says nothing.
    if (room < 0) mesh.visible = false;
    seen.x = Math.sign(seen.x) * Math.min(Math.abs(seen.x), Math.max(0, room));
    seen.y = Math.min(seen.y, above);
    mesh.position.copy(seen.applyMatrix4(cam.matrixWorld));
  }
  dispose() {
    this.board.dispose();
  }
}

/**
 * The name of what one can do somewhere, over it. It is read from afar, waits at the side of the picture for whoever
 * looks past it, and goes away when one is there.
 */
export class Name extends Words {
  readonly #at: T.Vector3;
  constructor(text: string, at: readonly [x: number, y: number, z: number], high = 0.9) {
    super(high);
    this.#at = new T.Vector3(...at);
    this.write(text);
  }
  move(at: readonly [x: number, y: number, z: number]) {
    this.#at.set(...at);
  }
  step(much: number, cam: T.PerspectiveCamera) {
    this.turn(this.#at, much, cam, "in");
  }
}
/** What the player's place says, beside its head, such as the floors and the columns up to there. */
export class Beside extends Words {
  readonly #at = new T.Vector3();
  #much = 0;
  constructor() {
    super(2);
  }
  /** Null: nothing. */
  step(dt: number, text: string | null, { x, z }: { x: number; z: number }, cam: T.PerspectiveCamera) {
    if (text) this.write(text);
    this.#much += ((text ? 1 : 0) - this.#much) * (1 - Math.exp(-dt * 10));
    this.turn(this.#at.set(x, 2.5, z), this.#much, cam, "in");
  }
}

/** A few words or a number that belong to one place, such as the steps of a ladder. */
export class Mark extends Words {
  readonly #at: T.Vector3;
  constructor(text: string, at: readonly [x: number, y: number, z: number], high: number) {
    super(high);
    this.#at = new T.Vector3(...at);
    this.write(text);
  }
  move(at: readonly [x: number, y: number, z: number]) {
    this.#at.set(...at);
  }
  /** `whole`: it is gone when one stands so close that the top of the picture cuts it. */
  step(much: number, cam: T.PerspectiveCamera, whole = false) {
    this.turn(this.#at, much, cam, whole ? "whole" : null);
  }
}
