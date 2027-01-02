import { Board } from "../yard/signs";
import type { Drawn } from "./plan";
import { spray } from "./things";
import { ROOM, WALL } from "./way";

/** How far it reaches over the place of the circuit, and how many dots a metre of it has. */
const OVER = 0.25;
const DOTS = 190;
const [WIDE, HIGH] = [ROOM.from - ROOM.to + 2 * OVER, ROOM.high - ROOM.low + 2 * OVER];
const MID = [(ROOM.low + ROOM.high) / 2, (ROOM.from + ROOM.to) / 2] as const;

/** What the materials that lie in the way look like. None of them says whether it lets a current through. */
const BARS: Readonly<Record<string, string>> = {
  נחושת: "#d9714f",
  ברזל: "#8b929d",
  אלומיניום: "#c3c9d3",
  כסף: "#dfe3ea",
  זהב: "#f0c02c",
  גרפיט: "#4b4b55",
  פליז: "#d8b04a",
  עץ: "#a4703f",
  זכוכית: "#a9dcd8",
  גומי: "#3a3a42",
  פלסטיק: "#5f86d9",
  קרמיקה: "#efe6d6",
  נייר: "#f4efe0",
};
const INK = "#14101f";
/** What a material looks like, wherever it is painted. */
export const paintOf = (name: string) => BARS[name] ?? "#8b929d";

type Painted = Pick<Drawn, "words" | "bars" | "rings" | "things" | "on">;
/** What is painted on the concrete, in one picture: the real things behind their signs, the materials, and the letters beside them. */
export class Words {
  readonly #board = new Board(Math.round(WIDE * DOTS), Math.round(HIGH * DOTS), 4);
  readonly mesh = this.#board.mesh;

  constructor() {
    this.mesh.scale.setScalar(HIGH);
    this.mesh.position.set(WALL.x + 0.045, ...MID);
    this.mesh.rotation.y = Math.PI / 2;
    this.mesh.visible = false;
  }
  #last: { drawn: Painted; size: number } | null = null;
  #lit = false;
  /** `size`: how many metres a unit of the plan is. */
  write(drawn: Painted, size: number) {
    this.#last = { drawn, size };
    this.#lit = false;
    this.#paint();
  }
  /** Whether the bulb behind the sign of the lamp is warm. */
  light(is: boolean) {
    if (is === this.#lit) return;
    this.#lit = is;
    this.#paint();
  }
  #paint() {
    if (!this.#last) return;
    const { drawn, size } = this.#last;
    const { words, bars, rings, things, on } = drawn;
    this.mesh.visible = words.length + bars.length + rings.length + things.length > 0;
    this.#board.draw((c) => {
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.lineJoin = "round";
      c.direction = "rtl";
      const place = (at: readonly [number, number]) => {
        const [, y, z] = on(at);
        return [(MID[1] - z + WIDE / 2) * DOTS, (MID[0] - y + HIGH / 2) * DOTS] as const;
      };
      const u = size * DOTS;
      for (const t of things) {
        c.save();
        c.translate(...place(t.at));
        spray(c, t, u, this.#lit);
        c.restore();
      }
      for (const { name, at, upright } of bars) {
        c.save();
        c.translate(...place(at));
        if (upright) c.rotate(-Math.PI / 2);
        c.beginPath();
        c.roundRect(-0.62 * u, -0.31 * u, 1.24 * u, 0.62 * u, 0.09 * u);
        c.fillStyle = paintOf(name);
        c.fill();
        c.save();
        c.clip();
        // A light edge above and a shade below, as a brush does it.
        c.fillStyle = "#ffffff66";
        c.fillRect(-u, -0.24 * u, 2 * u, 0.07 * u);
        c.fillStyle = "#14101f3d";
        c.fillRect(-u, 0.16 * u, 2 * u, 0.2 * u);
        c.restore();
        c.lineWidth = 0.075 * u;
        c.strokeStyle = INK;
        c.stroke();
        const px = (name.length > 7 ? 0.25 : name.length > 5 ? 0.3 : 0.38) * u;
        c.font = `700 ${px}px "Rubik Variable", sans-serif`;
        c.lineWidth = px * 0.24;
        c.strokeText(name, 0, px * 0.06);
        c.fillStyle = "#fff8ea";
        c.fillText(name, 0, px * 0.06);
        c.restore();
      }
      for (const at of rings) {
        // Twice around with a dry hand, as one marks something with chalk.
        const [x, y] = place(at);
        c.strokeStyle = "#fff8eae6";
        c.lineWidth = 0.05 * u;
        for (const [r, turn, squeeze] of [
          [0.78, 0.3, 0.9],
          [0.84, 1.9, 0.95],
        ] as const) {
          c.beginPath();
          c.ellipse(x, y, r * u, r * squeeze * u, turn, 0, 5.9);
          c.stroke();
        }
      }
      for (const { text, at, high } of words) {
        const px = high * u;
        c.font = `700 ${px}px "Rubik Variable", sans-serif`;
        const [x, y] = place(at);
        const spot = [x, y + px * 0.06] as const;
        c.lineWidth = px * 0.2;
        c.strokeStyle = INK;
        c.strokeText(text, ...spot);
        c.fillStyle = "#fff8ea";
        c.fillText(text, ...spot);
      }
    });
  }
  dispose() {
    this.#board.dispose();
  }
}
