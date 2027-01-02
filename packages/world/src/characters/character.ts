import {
  type Color,
  Frustum,
  Group,
  Matrix4,
  type Object3D,
  type PerspectiveCamera,
  Sphere,
  Vector3,
} from "three";
import { bytes } from "../street/load";
import { Acrobat, type Acting } from "./acrobat";
import { type Body, readBody } from "./body";
import type { Charge, ChargeOptions } from "./charge";
import { charges } from "./charges";
import { Choice, type Which } from "./choice";
import { characterById, type Character as Listed } from "./list";
import { ease, Motion } from "./motion";
import type { Paint } from "./paint";
import { type Going, type Hands, type Power, powers, type Target, type View } from "./powers";
import type { Doer, Doing } from "./strike";
import type { TrickName } from "./tricks";
import type { Bag } from "./tricks/bag";
import type { Mixer } from "./tricks/sound";

/** A little bigger than life, so that a small screen shows who it is. */
const TALL = 1.18;
/** Which way it faces while it waits: to us, and a little to its right hand. */
const TO_US = -0.5;

/** A head of this many points or less has no eyes that one could see. */
const FAINT = 8;
const HEAD = 0.28;
const [space, sight] = [new Matrix4(), new Frustum()];
const all = new Sphere(new Vector3(), 1.5);

/** Its own power, or another one that it has. */
export type PowerName = keyof typeof powers | TrickName;

/** The code of a move: how it answers, and how it sets an amount and pours it. */
export interface Skill {
  Power: new (hands: Hands) => Power;
  Charge: new (o: ChargeOptions) => Charge;
}
export async function skillOf(kind: Listed["power"]["kind"]): Promise<Skill> {
  const [Power, Charge] = await Promise.all([powers[kind](), charges[kind]()]);
  return { Power, Charge };
}

/** A character that lives in the street: its body, how it moves, and its own power. */
export class Player {
  readonly group = new Group();
  /** Which way it wants to face now, or null when that is up to where it goes. */
  wants: number | null = null;
  /** What is heard: a shoe, the drawing, the push and the landing. */
  onSound?: (name: "step" | "draw" | "throw" | "hit") => void;
  #body: Body;
  #motion: Motion;
  #power: Power;
  #calm: () => boolean;
  #wave = 9;
  #glad = 9;
  #still = 0;
  #charge: Charge | null = null;
  #paint: Paint;
  #is: Listed["power"];
  #skill: Skill;
  #helper?: Body;
  #hands: Hands;
  /** Its other powers, once they have come, and which one was chosen. */
  #bag: Bag | null = null;
  readonly #turns: Which<PowerName>;
  readonly #here = new Set<PowerName>();
  #powers: readonly PowerName[];
  #gone = false;
  /**
   * The powers are drawn for a camera that looks from the front, where 0 is towards us. In a place where the camera goes
   * round, everything is counted as it looks from there, and this turns it to where it really is.
   */
  #side = 0;
  #around = new Vector3();
  #sending = false;

  constructor(
    body: Body,
    power: Listed["power"],
    skill: Skill,
    paint: Paint,
    calm: () => boolean,
    helper?: Body,
    turns: Which<PowerName> = new Choice<PowerName>("", power.kind),
    stance?: Listed["stance"],
  ) {
    const { color } = power;
    this.#is = power;
    this.#skill = skill;
    this.#helper = helper;
    this.#paint = paint;
    this.#body = body;
    this.#calm = calm;
    body.group.scale.setScalar(TALL);
    const motion = new Motion(body, TALL, stance);
    motion.onStep = () => this.onSound?.("step");
    this.#motion = motion;
    const hear = (name: "draw" | "throw" | "hit") => this.onSound?.(name);
    this.#hands = { body, motion, paint, color, tall: TALL, calm, hear, helper };
    this.#power = new skill.Power(this.#hands);
    this.#turns = turns;
    this.#powers = [power.kind];
    this.group.add(body.group, this.#power.group);
  }

  /** A light of the place that falls on it now. Its own power outshines it. */
  beside: { at: Vector3; much: number; colour: Color } | null = null;

  /** What the place says about jumping and climbing now. Null: it only walks. */
  acts: Acting | null = null;
  #acro: Acrobat | null = null;

  /** Sends its power to a thing from where it stands. Ends when it lands. `side`: where the camera looks from, 0 is the front. */
  send(target: Target, side = 0): Promise<void> {
    const { position } = this.#body.group;
    const from = this.#out(v1.copy(position));
    this.#motion.recount(position, from, this.#side - side);
    position.copy(from);
    this.#side = side;
    this.#around.copy(from);
    this.#sending = true;
    const seen = { ...target, at: this.#in(target.at.clone()), turn: (target.turn ?? 0) - side };
    const now = this.#turns.take(this.#here);
    this.#bag?.move.rest();
    if (!this.#bag || now === this.#is.kind) return this.#power.start("send", seen);
    this.#power.rest();
    this.#bag.use(now as TrickName, "move");
    return this.#bag.move.start("send", seen);
  }
  /** The power of its next answer, or of its next pour. */
  get next(): PowerName {
    return this.#turns.next(this.#here);
  }
  /** Another one was chosen and hasn't come yet, so its own stands in for it. */
  get waits() {
    return !this.#bag && this.#turns.coming(1).length > 0;
  }
  /** What can be chosen here now: its own, and the others once they have come. The same list until that changes. */
  get powers() {
    return this.#powers;
  }
  /**
   * Its other powers come after it, so nobody waits for them: until then it uses its own. `quiet` ends in a moment when
   * there is time to get them ready, and `compile` gets the graphics chip ready.
   */
  async learn(
    o: {
      most?: number;
      mixer?: Mixer;
      quiet?(): Promise<void>;
      compile?(group: Object3D): Promise<unknown>;
    } = {},
  ) {
    const names = this.#turns.coming(o.most) as TrickName[];
    if (!names.length || this.#bag) return;
    const { pack } = await import("./tricks/bag");
    const bag = await pack(this.#hands, names);
    await bag.ready(o.quiet ?? (async () => {}));
    if (!this.#gone) await o.compile?.(bag.group);
    if (this.#gone) return bag.dispose();
    if (o.mixer) bag.mixer = o.mixer;
    this.#bag = bag;
    this.group.add(bag.group);
    for (const name of names) this.#here.add(name);
    this.#powers = [this.#is.kind, ...names];
  }
  /** Still busy with sending it, also a moment after it landed. */
  get sending() {
    return this.#sending;
  }
  /** From the world to how it is counted here, and back. */
  #in(p: Vector3) {
    return this.#side ? p.sub(this.#around).applyAxisAngle(UP, -this.#side).add(this.#around) : p;
  }
  #out(p: Vector3) {
    return this.#side ? p.sub(this.#around).applyAxisAngle(UP, this.#side).add(this.#around) : p;
  }
  /** Uses it on a thing that it stands next to. */
  touch(target: Target): Promise<void> {
    this.#bag?.move.rest();
    return this.#power.start("touch", target);
  }
  /** Its colour: the light of its power. */
  get color() {
    return this.#is.color;
  }
  /** Setting an amount of light and pouring it, each in its own way. */
  charge(font?: string): Charge {
    if (!this.#charge) {
      const [body, motion, tall] = [this.#body, this.#motion, TALL];
      this.#charge = new this.#skill.Charge({
        body,
        motion,
        tall,
        paint: this.#paint,
        color: this.#is.color,
        calm: this.#calm,
        font,
        helper: this.#helper,
        turn: () => {
          const now = this.#turns.take(this.#here);
          if (!this.#bag || now === this.#is.kind) return null;
          this.#bag.use(now as TrickName, "pour");
          return this.#bag.pour;
        },
      });
      this.group.add(this.#charge.group);
    }
    return this.#charge;
  }
  /** What it does with its whole body for now, such as striking with a hammer. Null: nothing but its own moves. */
  over(make: ((o: Doer) => Doing) | null) {
    this.#doing?.dispose();
    const counted = {
      in: (p: Vector3) => this.#in(p),
      out: (p: Vector3) => this.#out(p),
      side: () => this.#side,
    };
    const helper = this.#helper && {
      body: this.#helper,
      color: this.#is.color,
      inked: this.#paint.inked,
      calm: this.#calm,
    };
    this.#doing = make?.({ body: this.#body, motion: this.#motion, tall: TALL, counted, helper }) ?? null;
  }
  #doing: Doing | null = null;
  /** Waves, or stops waving. */
  cheer(on = true) {
    this.#wave = on ? 0 : 9;
    if (on) this.#glad = 0;
  }
  /** Drawn in fewer goes, for somebody who is one of some in the picture. */
  gather() {
    this.#body.gather();
  }
  /**
   * For somebody who only stands by: drawn only where the camera looks, and from afar without the small parts of the
   * face. `high`: of the page, in points.
   */
  spare(cam: PerspectiveCamera, high: number) {
    const { group } = this.#body;
    group.getWorldPosition(all.center).y += 1;
    sight.setFromProjectionMatrix(space.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    group.visible = sight.intersectsSphere(all);
    const far = Math.max(0.1, all.center.distanceTo(cam.position));
    this.#body.faint(((HEAD * (cam.projectionMatrix.elements[5] ?? 1)) / far) * (high / 2) < FAINT);
  }
  /** A smile. */
  glad() {
    this.#glad = 0;
  }

  move(dt: number, going: Going, view: View) {
    const { group } = this.#body;
    const { x, y, z } = this.#in(v2.set(going.x, going.y, going.z));
    const go = { ...going, x, y, z, facing: going.facing - this.#side };
    this.group.position.set(0, 0, 0);
    this.group.rotation.y = 0;
    this.group.updateMatrixWorld(true);
    const m = this.#motion;
    this.#still = go.speed > 0.3 ? 0 : this.#still + dt;
    this.#wave += dt;
    this.#glad += dt;
    m.mood.smile = this.#glad < 2.6 ? 1 : 0;
    m.mood.focus = 0;
    m.mood.wide = 0;
    m.mood.lift = 0;
    this.wants = null;
    let reach = 0;
    const answer = this.#power.act(dt, go, view) ?? this.#bag?.move.act(dt, go, view) ?? null;
    if (!answer) this.#sending = false;
    group.position.set(go.x, go.y, go.z);
    const off = answer?.off ?? this.#charge?.off;
    if (off) group.position.add(off);
    group.rotation.y = go.facing;
    group.updateMatrixWorld(true);
    if (answer) {
      this.wants = answer.facing;
      reach = answer.reach;
    } else if (this.#charge?.busy || this.#charge?.facing(group.position) != null) {
      this.wants = this.#charge?.facing(group.position) ?? null;
    } else if (this.#wave < 2.2) reach = this.#waving(go);
    // Standing around, it turns to whoever plays.
    else if (this.#still > 0.45) this.wants = TO_US;
    const ahead = angle(-go.facing);
    m.mood.look = go.speed < 0.3 && Math.abs(ahead) < 1.3 ? [(ahead * 180) / Math.PI, 2] : null;
    if (this.#doing) m.mood.look = this.#doing.look;
    m.reach.much += (reach - m.reach.much) * (1 - Math.exp(-dt * 16));
    if (m.reach.much < 0.01) m.reach.much = 0;
    if (this.acts && !off) {
      this.#acro ??= new Acrobat(this.#body, TALL, { in: (p) => this.#in(p), side: () => this.#side });
      this.#acro.now = this.acts;
      m.acro = this.#acro.over ? null : this.#acro;
      if (m.acro) this.wants = null;
    } else m.acro = null;
    // Who rides doesn't run.
    m.update(dt, off ? 0 : go.speed, off ? 0 : go.turn);
    this.#power.step(dt);
    this.#bag?.move.step(dt);
    const ray = this.#charge?.shine;
    const calm = this.#calm() ? 0.12 : 0.2;
    if (ray && ray.much > 0.02) this.#body.glow(this.#out(v3.copy(ray.from)), ray.much * calm);
    else {
      const other = this.#bag?.move;
      const from = other && other.bright > this.#power.bright ? other : this.#power;
      const { beside } = this;
      if (beside && from.bright < 0.02)
        this.#body.glow(this.#out(v3.copy(beside.at)), beside.much, beside.colour);
      else this.#body.glow(this.#out(v3.copy(from.lamp)), from.bright * calm);
    }
    if (!this.#side) return;
    if (this.wants !== null) this.wants += this.#side;
    this.group.position.copy(this.#out(v3.set(0, 0, 0)));
    this.group.rotation.y = this.#side;
    this.group.updateMatrixWorld(true);
  }

  #waving(go: Going): number {
    const m = this.#motion;
    this.wants = 0;
    const t = this.#wave;
    m.reach.open = 1;
    // Up beside the head, on the side of its right hand.
    const side = -0.42 + (this.#calm() ? 0 : 0.1 * Math.sin(t * 9));
    m.reach.to.set(
      go.x + side * Math.cos(go.facing) + 0.16 * Math.sin(go.facing),
      go.y + 1.66 * TALL,
      go.z - side * Math.sin(go.facing) + 0.16 * Math.cos(go.facing),
    );
    return ease(0, 0.3, t) * (1 - ease(1.8, 2.2, t));
  }

  dispose() {
    this.#doing?.dispose();
    this.#gone = true;
    this.#charge?.dispose();
    this.#bag?.dispose();
    this.#power.dispose();
    this.#body.dispose();
  }
}

/** Reads a character, its move and whoever helps it. Only these are loaded, and none of the others. */
export async function summon(
  { id, file, power, more, stance }: Listed,
  paint: Paint,
  calm: () => boolean,
  signal: AbortSignal,
  onBytes: (n: number) => void = () => {},
  far = false,
): Promise<Player> {
  const [skill, mine, other] = await Promise.all([
    skillOf(power.kind),
    bytes(file, onBytes, signal),
    power.helper ? bytes(power.helper, onBytes, signal) : undefined,
  ]);
  const body = await readBody(mine, paint, power.color, false, far);
  const helper = other && (await readBody(other, paint, power.color, true));
  return new Player(body, power, skill, paint, calm, helper, choiceOf({ id, power, more }), stance);
}
/** What was chosen for each character. */
const choices = new Map<string, Choice<PowerName>>();
function choiceOf({ id, power, more }: Pick<Listed, "id" | "power" | "more">) {
  const choice = choices.get(id) ?? new Choice<PowerName>(id, power.kind, more);
  choices.set(id, choice);
  return choice;
}
/** From now on this character uses this power, in every place, until another one is chosen. */
export const choosePower = (character: string | undefined, power: PowerName) =>
  choiceOf(characterById(character)).choose(power);
const UP = new Vector3(0, 1, 0);
const [v1, v2, v3] = [new Vector3(), new Vector3(), new Vector3()];
const angle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
