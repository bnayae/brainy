import { Group, Matrix4, Vector3 } from "three";
import { type Coat, inside, Maker, outline } from "../instruments/maker";
import { Lacquer } from "../instruments/paint";
import type { Body } from "./body";
import type { Side } from "./hands";
import type { Paint } from "./paint";

/** How far the watch sits up the arm from the wrist, and how thick the sleeve is there, in metres. */
const UP = 0.014;
const THICK = [0.043, 0.037] as const;
/** How much higher its glass is than the band, so the sleeve doesn't cover it. */
const LIFT = 0.011;

/** The watch of power on the wrist: a dark band, a glass of light, and a ring that turns. */
export class Watch {
  readonly group = new Group();
  /** The middle of its glass, and the way out of it, in the world. */
  readonly at = new Vector3();
  readonly out = new Vector3(0, 1, 0);
  /** The light in the glass, from 0 to 1. */
  lit = 0.4;
  #body: Body;
  #side: Side;
  #lacquer: Lacquer;
  #band = new Group();
  #ring: Group;

  constructor(body: Body, side: Side, paint: Paint, color: string) {
    this.#body = body;
    this.#side = side;
    this.#lacquer = new Lacquer(paint);
    const glow: Coat = { color, finish: "glow" };
    const metal: Coat = { color: "#a7a3b8", finish: "metal" };
    const dark: Coat = { color: "#2b2338", finish: "gloss", edge: "#5d4c80" };
    // Along z is the arm, to the hand. y is out of the glass.
    const m = new Maker();
    const [w, h] = THICK;
    const N = 20;
    const hoop = (z: number, more: number) =>
      Array.from({ length: N }, (_, i) => {
        const a = (i / N) * Math.PI * 2;
        return [Math.cos(a) * (w + more), Math.sin(a) * (h + more), z] as const;
      });
    m.loft(
      [hoop(-0.0165, 0.0005), hoop(-0.0145, 0.0045), hoop(0.0145, 0.0045), hoop(0.0165, 0.0005)],
      dark,
      true,
    );
    m.loft([hoop(-0.002, 0.0052), hoop(0.002, 0.0052)], glow, true);
    m.group({ at: [0, h + LIFT, 0] }, () => {
      m.lathe(
        [
          [0, 0.012],
          [0.026, 0.012],
          [0.029, 0.009],
          [0.031, -LIFT - 0.004],
        ],
        24,
        dark,
      );
      // The glass, with her triangle in it.
      m.lathe(
        [
          [0, 0.0135],
          [0.0205, 0.0132],
        ],
        24,
        { color: "#171126", finish: "gloss" },
      );
      const t = outline(
        [0, 1, 2].map((i) => [
          Math.sin((i * Math.PI * 2) / 3) * 0.0135,
          Math.cos((i * Math.PI * 2) / 3) * 0.0135,
        ]),
      );
      m.group({ at: [0, 0.0142, 0], turn: [90, 0, 0] }, () => m.ribbon(inside(t, 0.001), 0, 0.0028, glow));
    });
    this.#band.add(this.#lacquer.mesh(m.done()));
    const r = new Maker();
    r.lathe(
      [
        [0.0215, 0.013],
        [0.0225, 0.0165],
        [0.0275, 0.0155],
        [0.0305, 0.009],
      ],
      24,
      metal,
    );
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2;
      r.box([0.003, 0.0045, 0.0032], 0.0008, i ? metal : glow, {
        at: [Math.sin(a) * 0.029, 0.0125, Math.cos(a) * 0.029],
        turn: [0, (a * 180) / Math.PI, 0],
      });
    }
    this.#ring = this.#lacquer.mesh(r.done(), { shadow: false });
    this.#ring.position.y = h + LIFT;
    this.#band.add(this.#ring);
    this.#band.matrixAutoUpdate = false;
    this.group.add(this.#band);
    this.step();
  }

  /** How many rounds the ring was turned. */
  turn(rounds: number) {
    this.#ring.rotation.y = -rounds * Math.PI * 2;
  }
  /** After the body has moved. */
  step() {
    const b = this.#body;
    const s = this.#side;
    const wrist = b.at(`${s}Hand`);
    const elbow = b.at(`${s}ForeArm`);
    const arm = v1.copy(wrist).sub(elbow).normalize();
    // Out of the back of the hand.
    const palm = v2
      .copy(b.at(`${s}HandIndex1`))
      .sub(wrist)
      .cross(v3.copy(b.at(`${s}HandPinky1`)).sub(wrist));
    if (s === "Right") palm.negate();
    palm.addScaledVector(arm, -palm.dot(arm)).normalize();
    const side = v3.crossVectors(palm, arm);
    const m = this.#band.matrix.makeBasis(side, palm, arm);
    m.setPosition(v4.copy(wrist).addScaledVector(arm, -UP));
    m.premultiply(m4(b, `${s}ForeArm`));
    this.#band.matrixWorldNeedsUpdate = true;
    this.out.set(0, 1, 0).transformDirection(m);
    this.at.set(0, THICK[1] + LIFT + 0.014, 0).applyMatrix4(m);
    this.#lacquer.bright = this.lit;
  }
  dispose() {
    this.#lacquer.dispose();
  }
}
/** From the resting body to where a joint has brought it. */
function m4(body: Body, joint: string) {
  const r = body.at(joint);
  return tmp.copy(body.joint(joint).matrixWorld).multiply(tmp2.makeTranslation(-r.x, -r.y, -r.z));
}
const [tmp, tmp2] = [new Matrix4(), new Matrix4()];
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
