import { Group } from "three";
import { lettering, type MarkPaint } from "../street/marks";
import type { Mark, Tile, Way } from "./ground";
import { Board } from "./signs";

/** Metres: how wide the drawing in a circle is, and how high the letters under it are. */
const DRAWING = 1.5;
const LETTERS = 0.62;
/** And a number in it. */
const NUMBER = 0.72;
/** Seconds: when the first one comes up, the time between two of them, one jump, and the rest until they jump again. */
const WAIT = 0.35;
const BETWEEN = 0.17;
const JUMP = 0.5;
const REST = 6;

/** How a way is painted in a circle. */
export interface WayPaint {
  inked: boolean;
  line: string;
  /** What is counted, and what isn't. */
  full: string;
  empty: string;
}

/** The ground from above, what this way counts of it, and the lines that it measures. */
const drawingOf =
  (plan: NonNullable<Way["plan"]>, { inked, line, full, empty }: WayPaint) =>
  (c: CanvasRenderingContext2D, size: number) => {
    const { outline, cells, clip, twin, marks } = plan;
    const parts = twin ? [outline, twin] : [outline];
    const [xs, ys] = [0, 1].map((k) => [...parts.flat(), ...cells].map((d) => d[k as 0 | 1])) as [
      number[],
      number[],
    ];
    const [left, low] = [Math.min(...xs), Math.min(...ys)];
    const [w, h] = [
      Math.max(...parts.flat().map((d) => d[0])) - left,
      Math.max(...parts.flat().map((d) => d[1])) - low,
    ];
    // Inside of the round line, with room for the arrows beside it.
    const room = Math.max(w, h) * 0.17;
    const u = (size * 0.97) / Math.hypot(w + 2 * room, h + 2 * room);
    const at = ([x, y]: Tile): [number, number] => [
      size / 2 + (x - left - w / 2) * u,
      size / 2 + (h / 2 + low - y) * u,
    ];
    const path = (...all: (readonly Tile[])[]) => {
      c.beginPath();
      for (const dots of all) {
        dots.forEach((d, i) => {
          if (i) c.lineTo(...at(d));
          else c.moveTo(...at(d));
        });
        c.closePath();
      }
    };
    c.lineJoin = "round";
    c.lineCap = "round";
    for (const p of parts) {
      path(p);
      c.fillStyle = empty;
      c.fill();
    }
    c.save();
    if (clip) {
      path(...clip);
      c.clip();
    }
    for (const [x, y] of cells) {
      const [px, py] = at([x, y + 1]);
      c.fillStyle = full;
      if (!inked) c.fillRect(px, py, u + 0.5, u + 0.5);
      else {
        // Ink has no colour, so what is counted is full of lines.
        c.save();
        c.beginPath();
        c.rect(px, py, u, u);
        c.clip();
        c.strokeStyle = line;
        c.lineWidth = 2;
        for (let i = -size; i < size; i += 7) {
          c.beginPath();
          c.moveTo(i, 0);
          c.lineTo(i + size, size);
          c.stroke();
        }
        c.restore();
      }
    }
    c.restore();
    c.strokeStyle = line;
    for (const p of parts) {
      path(p);
      c.lineWidth = p === twin ? 2.5 : 4;
      c.stroke();
    }
    // A way that counts no ground counts only these lines, so they have its colour.
    const paint = cells.length || inked ? line : full;
    for (const mark of marks) arrow(c, mark, at, { paint, out: room * 0.62, edge: empty });
  };
function arrow(
  c: CanvasRenderingContext2D,
  { lines, side, cut }: Mark,
  at: (t: Tile) => [number, number],
  { paint, out, edge }: { paint: string; out: number; edge: string },
) {
  const [dx, dy] = side ? beside[side] : [0, 0];
  const draw = (color: string, wide: number, more: number) => {
    c.strokeStyle = color;
    c.fillStyle = color;
    for (const { from, to } of lines) {
      const [x, y] = at([from[0] + dx * out, from[1] + dy * out]);
      const [X, Y] = at([to[0] + dx * out, to[1] + dy * out]);
      const turn = Math.atan2(Y - y, X - x);
      const back = cut ? 0 : 14;
      c.lineWidth = wide;
      c.setLineDash(cut ? [16, 18] : []);
      c.beginPath();
      c.moveTo(x, y);
      c.lineTo(X - Math.cos(turn) * back, Y - Math.sin(turn) * back);
      c.stroke();
      c.setLineDash([]);
      if (cut) continue;
      c.lineWidth = more;
      c.beginPath();
      c.moveTo(X + Math.cos(turn) * 8, Y + Math.sin(turn) * 8);
      for (const by of [2.45, -2.45]) c.lineTo(X + Math.cos(turn + by) * 30, Y + Math.sin(turn + by) * 30);
      c.closePath();
      c.fill();
      if (more) c.stroke();
    }
  };
  draw(edge, 20, 8);
  draw(paint, 11, 0.01);
}
const beside = { near: [0, -1], far: [0, 1], left: [-1, 0], right: [1, 0] } as const;

/** The ways to choose from: a drawing in each circle, and its exercise on the ground under it. */
export class Ways {
  readonly group = new Group();
  #paint: WayPaint;
  #sign: MarkPaint["sign"];
  #ways: readonly Way[] = [];
  #boards: { drawing: Board; words: Board }[] = [];
  #time = 0;
  /** Since somebody last did something. */
  #idle = 0;

  constructor(paint: WayPaint, { sign }: MarkPaint) {
    this.#paint = paint;
    this.#sign = sign;
  }
  get here() {
    return this.#ways.length > 0;
  }
  show(ways: readonly Way[]) {
    const old = this.#ways;
    if (ways === old || (!ways.length && !old.length)) return;
    const same = ways.length === old.length && ways.every((w, i) => w.plan === old[i]?.plan);
    this.#ways = ways;
    if (same) {
      // Only what is written changed, such as what a way comes to.
      ways.forEach((w, i) => {
        if (w.text !== old[i]?.text) this.#write(i);
      });
      this.#idle = 0;
      return;
    }
    this.#clear();
    this.#time = 0;
    this.#idle = 0;
    ways.forEach((w, i) => {
      const drawing = new Board(320, 320, 1.6);
      const { plan } = w;
      if (plan) drawing.draw((c) => drawingOf(plan, this.#paint)(c, 320));
      const words = new Board(560, 112, 1.6);
      for (const { mesh } of [drawing, words]) {
        mesh.rotation.x = -Math.PI / 2;
        mesh.material.polygonOffset = true;
        mesh.material.polygonOffsetFactor = -4;
        mesh.material.polygonOffsetUnits = -4;
        this.group.add(mesh);
      }
      this.#boards.push({ drawing, words });
      this.#write(i);
    });
  }
  #write(i: number) {
    const { text } = this.#ways[i] as Way;
    this.#boards[i]?.words.draw((c, w, h) => {
      // Where there is no circle there is no shadow of a word either.
      if (!text) return;
      let size = h * 0.74;
      const font = () => {
        c.font = `800 ${size}px ${this.#sign.font}`;
      };
      font();
      const wide = c.measureText(text).width;
      if (wide > w * 0.94) size *= (w * 0.94) / wide;
      c.direction = /[֐-׿]/.test(text) ? "rtl" : "ltr";
      lettering(c, text, [w / 2, h / 2, w, h], size, this.#sign, 800);
    });
  }
  /** They jump again: this is what one can choose. */
  beckon() {
    this.#idle = REST;
  }
  /**
   * `at` is where each circle is, `big` how many times a usual one it is, and `wide` how much room the words of one have. `tilt` is how steeply one looks at the
   * ground: the letters lie on it, and are longer so that they read as if they stood. Returns how high each circle is in
   * its jump, and how big.
   */
  step(
    dt: number,
    {
      at,
      big: size,
      wide,
      tilt,
      calm,
      stands,
    }: { at: [number, number][]; big: number; wide: number; tilt: number; calm: boolean; stands: boolean },
  ): { up: number; scale: number }[] {
    this.#time += dt;
    this.#idle = stands ? 0 : this.#idle + dt;
    // After a while without a choice they jump once more, one after the other, and lower.
    if (this.#idle > REST + JUMP + BETWEEN * 3) this.#idle = 0;
    // What lies on the ground is seen shorter than it is, and a drawing has to keep its shape.
    const long = Math.min(1.7, 1 / Math.max(0.3, Math.sin(tilt)));
    return this.#boards.map(({ drawing, words }, i) => {
      const come = calm ? 1 : Math.min(1, Math.max(0, (this.#time - WAIT - i * BETWEEN) / JUMP));
      const again = calm ? 0 : Math.min(1, Math.max(0, (this.#idle - REST - i * BETWEEN) / JUMP));
      const scale = come <= 0 ? 0 : 1 + 2.7 * (come - 1) ** 3 + 1.7 * (come - 1) ** 2;
      const up = Math.sin(Math.PI * come) * 0.75 + Math.sin(Math.PI * again) * 0.4;
      const [x, z] = at[i] ?? [0, 0];
      const off = this.#ways[i]?.wrong ? 0.5 : 1;
      drawing.mesh.position.set(x, 0.022 + up, z);
      const big = DRAWING * size * Math.max(0.001, scale);
      drawing.mesh.scale.set(big, big * long, 1);
      drawing.mesh.material.opacity = off;
      // A number is painted into the near half of its circle, so whoever stands there doesn't hide it.
      const number = !this.#ways[i]?.plan && /^\d+$/.test(this.#ways[i]?.text ?? "");
      const high = number ? NUMBER * size : Math.min(LETTERS, wide / 5);
      const tall = high * long;
      words.mesh.position.set(
        x,
        0.024 + (number ? up : 0),
        z + (number ? 0.5 : 1.06) * size + (number ? 0 : 0.06 + tall / 2),
      );
      words.mesh.scale.set(high, tall, 1);
      words.mesh.material.opacity = come * (number ? off : 1);
      return { up, scale };
    });
  }
  #clear() {
    for (const { drawing, words } of this.#boards)
      for (const b of [drawing, words]) {
        this.group.remove(b.mesh);
        b.dispose();
      }
    this.#boards = [];
  }
  dispose() {
    this.#clear();
  }
}
