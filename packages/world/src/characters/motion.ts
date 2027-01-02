import { type Bone, Euler, Quaternion, Vector3 } from "three";
import type { Body } from "./body";

const DEG = Math.PI / 180;
const TURN = Math.PI * 2;
export const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));
const mix = (a: number, b: number, t: number) => a + (b - a) * t;
/** From 0 to 1 between a and b, soft at both ends. */
export const ease = (a: number, b: number, x: number) => {
  const t = clamp((x - a) / (b - a), 0, 1);
  return t * t * (3 - 2 * t);
};

/** A closed curve through points of [part of the step, value]. */
function loop(points: [number, number][]) {
  const n = points.length;
  const at = (i: number) => points[(i + n) % n] as [number, number];
  return (phase: number) => {
    const p = phase - Math.floor(phase);
    let i = n - 1;
    for (let k = 0; k < n; k++) if (p >= at(k)[0]) i = k;
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const wide = c[0] > b[0] ? c[0] - b[0] : c[0] - b[0] + 1;
    const from = p >= b[0] ? p - b[0] : p - b[0] + 1;
    const t = from / wide;
    const t2 = t * t;
    const t3 = t2 * t;
    return (
      (2 * t3 - 3 * t2 + 1) * b[1] +
      (t3 - 2 * t2 + t) * (c[1] - a[1]) * 0.5 +
      (3 * t2 - 2 * t3) * c[1] +
      (t3 - t2) * (d[1] - b[1]) * 0.5
    );
  };
}
// How far each joint of a leg bends through one stride, in degrees. 0 is when the foot lands.
const run = {
  hip: loop([
    [0, 42],
    [0.1, 26],
    [0.2, 2],
    [0.3, -24],
    [0.4, -28],
    [0.56, 14],
    [0.72, 60],
    [0.88, 56],
  ]),
  knee: loop([
    [0, 18],
    [0.1, 36],
    [0.2, 26],
    [0.3, 10],
    [0.42, 46],
    [0.58, 112],
    [0.74, 92],
    [0.9, 28],
  ]),
  foot: loop([
    [0, 4],
    [0.1, 18],
    [0.2, 14],
    [0.3, -28],
    [0.42, -24],
    [0.6, 2],
    [0.84, 6],
  ]),
};
const walk = {
  hip: loop([
    [0, 26],
    [0.15, 18],
    [0.35, 0],
    [0.55, -12],
    [0.65, -4],
    [0.8, 22],
    [0.92, 29],
  ]),
  knee: loop([
    [0, 4],
    [0.14, 16],
    [0.35, 6],
    [0.52, 14],
    [0.68, 58],
    [0.82, 34],
    [0.94, 4],
  ]),
  foot: loop([
    [0, 2],
    [0.1, -6],
    [0.35, 8],
    [0.52, 2],
    [0.62, -18],
    [0.78, 2],
    [0.92, 4],
  ]),
};
const SIDES = ["Left", "Right"] as const;
const FINGERS = { Index: 0, Middle: 3, Ring: 6, Pinky: 8 } as const;
/** How far each part of a finger is bent in a hand that hangs, in degrees. The small finger is bent the most. */
const HANGS = { Index: [6, 20, 30], Middle: [10, 26, 38], Ring: [14, 32, 46], Pinky: [18, 38, 52] } as const;

/** How one character stands and holds itself. Each has its own, and what is left out is the ordinary way. */
export interface Stance {
  /** How much longer the neck is than in the file, in metres. */
  neck?: number;
  /** How much the chin and the chest are up, in degrees. */
  chin?: number;
  chest?: number;
  /** How far the shoulders go down when nothing has to be ready, in degrees. */
  down?: number;
  /** How much farther from the body the arms hang, in degrees. */
  arms?: number;
  /** How much farther back the right arm and the left one hang, and how much straighter their elbows are, in degrees. */
  back?: readonly [right: number, left: number];
  straight?: readonly [right: number, left: number];
  /** How far behind the hands their line lies, in metres, where a fold of the hand would show it. */
  line?: number;
  /** How much it smiles when nothing happens, up to 1. Less than 0 closes a mouth that was drawn open. */
  smile?: number;
  /** The leg that it likes to stand on: 1 is the left one, -1 the right one. */
  leg?: number;
  /** The way it was drawn standing, turned on top of the ordinary way: joint by joint, in degrees around x, y and z. */
  stand?: Readonly<Record<string, readonly [x: number, y: number, z: number]>>;
}

/** What a character feels and does beyond running. All from 0 to 1, but the last two. */
export interface Mood {
  smile: number;
  focus: number;
  wide: number;
  /** Lifts the hair, when energy gathers. */
  lift: number;
  /** Where to look, in degrees from straight ahead: to its left, and down. */
  look: [yaw: number, pitch: number] | null;
}

/** Turns a joint, in degrees around x, y and z. */
export type Bend = (joint: string, x: number, y: number, z: number, much?: number) => void;
/** Something that the whole body does over standing and running, such as playing an instrument. */
export interface Over {
  /** How high the hips are while it sits, in metres of the resting body. Without it the shoes stand on the ground. */
  readonly seat?: number;
  /** How high it jumps now, in the same metres. */
  readonly air?: number;
  /** 1 while the arms that it doesn't use may hang freely, as in standing. Without it they are held ready. */
  readonly ease?: number;
  /** Bends joints, before the shoes are put on the ground. */
  pose(bend: Bend, dt: number): void;
  /** Puts the hands where they belong, once the body stands. */
  hold(dt: number): void;
}

/** A jump, a roll or a climb: for that long the whole body is its own, and not what standing and running make of it. */
export interface Acro {
  /** The shoes aren't on the ground, so none of them is heard. */
  readonly aloft: boolean;
  /** Turns the joints, over everything else that the body does. */
  pose(dt: number): void;
  /** Moves the hips from where the shoes on the ground put them, in metres of the resting body. */
  place(hips: Vector3): void;
  /** Puts hands and feet where they hold on, once the body is there. */
  hold(dt: number): void;
}

interface Lock {
  bone: Bone;
  along: Vector3;
  long: number;
  stiff: number;
  most: number;
  tip: Vector3 | null;
  speed: Vector3;
}

/**
 * How a character moves: computed from how fast it goes, and not played from a recording, so it answers at once and
 * fits every body with the shared skeleton.
 */
export class Motion {
  /** Called when a foot lands. */
  onStep?: () => void;
  /** Where the right hand goes, and how much. */
  readonly reach = { to: new Vector3(), much: 0, open: 0 };
  /** What it does now besides standing and running. */
  over: Over | null = null;
  /** A jump, a roll or a climb that it is in the middle of. */
  acro: Acro | null = null;
  readonly mood: Mood = { smile: 0, focus: 0, wide: 0, lift: 0, look: null };
  #body: Body;
  #time = 0;
  #phase = 0;
  #speed = 0;
  #accel = 0;
  #turn = 0;
  #blink = 0;
  #nextBlink = 1.5;
  #gaze = { x: 0, y: 0, toX: 0, toY: 0, next: 1 };
  #head = { yaw: 0, pitch: 0 };
  #face = { smile: 0.15, focus: 0, wide: 0 };
  #hipHigh = 0;
  #sink = 0;
  /** How much the body is at ease, from 0 to 1. What the whole body does is built on arms that are held ready. */
  #ease = 1;
  #started = false;
  #soles: [Bone, Vector3][];
  #fingers: Record<string, { across: Vector3; along: Vector3 }> = {};
  /** How the joints of a hand that hangs are turned. */
  #hangs: Record<string, Quaternion> = {};
  readonly #stance: Required<Omit<Stance, "line">>;
  /** The joints of its own way of standing. */
  readonly #drawn: [string, readonly [number, number, number]][];
  #locks: Lock[] = [];

  /** How much bigger than life the body stands in the street. */
  readonly #tall: number;

  constructor(body: Body, tall = 1, stance: Stance = {}) {
    this.#tall = tall;
    this.#stance = {
      neck: 0,
      chin: 0,
      chest: 0,
      down: 11,
      arms: 0,
      back: [0, 0],
      straight: [0, 0],
      smile: 0.2,
      leg: 0,
      stand: {},
      ...stance,
    };
    this.#drawn = Object.entries(this.#stance.stand);
    this.#body = body;
    if (stance.line) body.line(stance.line);
    this.#hipHigh = body.at("Hips").y;
    this.#soles = SIDES.flatMap((s): [Bone, Vector3][] => {
      const foot = body.at(`${s}Foot`);
      const toe = body.at(`${s}ToeBase`);
      return [
        [body.joint(`${s}Foot`), new Vector3(0, -foot.y, -0.055)],
        [body.joint(`${s}Foot`), new Vector3(0, -foot.y, toe.z - foot.z)],
        [body.joint(`${s}ToeBase`), new Vector3(0, 0.01 - toe.y, 0.085)],
      ];
    });
    for (const s of SIDES) {
      const hand = body.at(`${s}Hand`);
      const to = (finger: string) => body.at(`${s}Hand${finger}1`).clone().sub(hand);
      const palm = to("Index").cross(to("Pinky")).normalize();
      if (s === "Left") palm.negate();
      const along = to("Middle").normalize();
      const across = along.clone().cross(palm).normalize();
      this.#fingers[s] = { across, along };
      // In a hand that hangs the fingers are side by side and softly bent, and the thumb lies along the first one.
      const way = (a: number, p: number, i: number) =>
        new Vector3().addScaledVector(along, a).addScaledVector(palm, p).addScaledVector(across, i);
      const curl = (deg: number) => way(Math.cos(deg * DEG), Math.sin(deg * DEG), 0);
      const inner = Math.sign(to("Index").sub(to("Pinky")).dot(across));
      const parts: [string, Vector3[]][] = [
        ["Thumb", [way(0.8, 0.45, inner * 0.4), way(0.93, 0.36, inner * 0.02), way(0.95, 0.3, inner * -0.1)]],
        ...Object.entries(HANGS).map(([f, a]): [string, Vector3[]] => [f, a.map(curl)]),
      ];
      for (const [finger, ways] of parts) {
        const turned = new Quaternion();
        const at = [1, 2, 3].map((i) => body.at(`${s}Hand${finger}${i}`));
        const rests = [0, 1].map((i) =>
          (at[i + 1] as Vector3)
            .clone()
            .sub(at[i] as Vector3)
            .normalize(),
        );
        rests.push(rests[1] as Vector3);
        ways.forEach((to, i) => {
          const local = to.normalize().applyQuaternion(turned.clone().invert());
          const q = new Quaternion().setFromUnitVectors(rests[i] as Vector3, local);
          this.#hangs[`${s}Hand${finger}${i + 1}`] = q;
          turned.multiply(q);
        });
      }
    }
    // The neck comes out of the collar, half of it below the head and half where it begins.
    for (const [name, below] of [
      ["Neck", "Spine2"],
      ["Head", "Neck"],
    ] as const) {
      const bone = body.joint(name);
      bone.position.copy(body.at(name)).sub(body.at(below));
      bone.position.y += this.#stance.neck / 2;
    }
    for (const name of ["hairF", "hairL", "hairR", "hairBL", "hairBR"]) {
      const first = body.bones[name];
      const second = body.bones[`${name}2`];
      if (!first) continue;
      const way = second ? body.at(`${name}2`).clone().sub(body.at(name)) : new Vector3(0, -0.05, 0);
      const long = way.length();
      const lock = (bone: Bone, k: number, stiff: number, most: number): Lock => ({
        bone,
        along: way.clone().normalize(),
        long: long * k * tall,
        stiff,
        most,
        tip: null,
        speed: new Vector3(),
      });
      this.#locks.push(lock(first, 1, 170, 0.5));
      if (second) this.#locks.push(lock(second, 0.9, 95, 0.65));
    }
  }

  /** The world is counted from another side now: turned, and what was at `from` is at `to`. What swings comes along. */
  recount(from: Vector3, to: Vector3, by: number) {
    const up = v3.set(0, 1, 0);
    for (const { tip, speed } of this.#locks) {
      tip?.sub(from).applyAxisAngle(up, by).add(to);
      speed.applyAxisAngle(up, by);
    }
  }

  /** Where a joint is now, in the world. */
  at(joint: string, out: Vector3): Vector3 {
    return out.setFromMatrixPosition(this.#body.joint(joint).matrixWorld);
  }

  /** Degrees around x, y and z. */
  #bend(name: string, x: number, y: number, z: number) {
    this.#body.joint(name).rotation.set(x * DEG, y * DEG, z * DEG, "YXZ");
  }

  /** Turns a joint away from how it is now, so an `over` adds to standing and to breathing. */
  #add: Bend = (name, x, y, z, much = 1) => {
    const bone = this.#body.bones[name];
    if (!bone) return;
    e1.set(x * DEG * much, y * DEG * much, z * DEG * much, "YXZ");
    bone.quaternion.multiply(q1.setFromEuler(e1));
  };

  /** Metres and radians a second. */
  update(dt: number, quick: number, turn: number) {
    const speed = quick / this.#tall;
    this.#time += dt;
    const t = this.#time;
    const soft = (k: number) => 1 - Math.exp(-dt * k);
    this.#accel += (clamp((speed - this.#speed) / Math.max(dt, 1e-3), -14, 14) - this.#accel) * soft(7);
    this.#speed = speed;
    this.#turn += (turn - this.#turn) * soft(8);
    // From standing to walking, from walking to running, and to running fast.
    const go = ease(0.05, 1, speed);
    const r = ease(1.6, 3.4, speed);
    const fast = ease(3.4, 6.5, speed);
    const idle = 1 - go;
    this.#ease += ((this.over ? (this.over.ease ?? 0) : 1) - this.#ease) * soft(9);
    // At ease the shoulders are down and a little back, and the arms hang beside the body. For running they are bent.
    const loose = this.#ease * (1 - r * go);
    const steps = Math.floor(this.#phase * 2);
    // The stride and the speed belong together, or the feet would slide.
    this.#phase += (dt * speed) / mix(1.12, mix(2.15, 2.9, fast), r);
    if (Math.floor(this.#phase * 2) !== steps && go > 0.3 && !this.acro?.aloft) this.onStep?.();
    const p = this.#phase;
    const wide = mix(0.94, 1.08, fast);
    const leg = (phase: number) => ({
      hip: mix(walk.hip(phase), run.hip(phase) * wide, r) * go,
      knee: mix(walk.knee(phase), run.knee(phase) * wide, r) * go,
      foot: mix(walk.foot(phase), run.foot(phase), r) * go,
    });
    const left = leg(p);
    const right = leg(p + 0.5);
    // Standing: the weight rests on one leg and then goes to the other, and the chest breathes.
    const { leg: likes, chin, chest, down: low, arms, back: behind, straight } = this.#stance;
    const side = mix(Math.sin(t * 0.55), Math.sign(likes), Math.abs(likes) * this.#ease);
    // Who has a way of standing of its own keeps it, and only breathes and shifts a little in it.
    const own = this.#drawn.length > 0 ? loose * idle : 0;
    const sway =
      mix(mix(side, 1.25 * Math.tanh(side * 2.2), this.#ease), Math.sin(t * 0.55) * 0.3, own) * idle;
    const breath = Math.sin(t * 1.9);
    const lean =
      mix(2, mix(7, 13, fast), r) * go +
      clamp(this.#accel * 1.9, 0, 18) -
      clamp(-this.#accel * 2.2, 0, 20) * go;
    const roll = clamp(-this.#turn * 4.5 * go, -16, 16);
    const c = Math.cos(p * TURN);
    const s = Math.sin(p * TURN);
    this.#bend(
      "Hips",
      lean * 0.55 + 2 * go,
      c * mix(5, 9, r) * go + sway * 3,
      roll * 0.8 - s * 3 * go + sway * 2.2,
    );
    // The feet are a little apart and turned out, and stay where they are while the hips go to a side.
    const [apart, tilted] = [2.4 * idle * this.#ease, sway * 1.7];
    const outward = (4 + 5 * this.#ease) * idle;
    this.#bend(
      "LeftUpLeg",
      -left.hip - lean * 0.3 - 2 * idle - 3 * Math.max(0, sway),
      outward,
      -2.2 * go - sway * 2.2 - roll * 0.5 + apart - tilted,
    );
    this.#bend(
      "RightUpLeg",
      -right.hip - lean * 0.3 - 2 * idle + 3 * Math.min(0, sway),
      -outward,
      2.2 * go - sway * 2.2 - roll * 0.5 - apart - tilted,
    );
    this.#bend("LeftLeg", left.knee + idle * (4 + Math.max(0, sway) * 7), 0, 0);
    this.#bend("RightLeg", right.knee + idle * (4 + Math.max(0, -sway) * 7), 0, 0);
    this.#bend("LeftFoot", -left.foot - idle * (2 + Math.max(0, sway) * 4), 0, 0);
    this.#bend("RightFoot", -right.foot - idle * (2 + Math.max(0, -sway) * 4), 0, 0);
    const toe = (phase: number) => {
      const x = phase - Math.floor(phase);
      return -26 * ease(0.15, 0.29, x) * (1 - ease(0.31, 0.42, x)) * go;
    };
    this.#bend("LeftToeBase", toe(p), 0, 0);
    this.#bend("RightToeBase", toe(p + 0.5), 0, 0);
    const twist = c * mix(5, 11, r) * go;
    this.#bend("Spine", lean * 0.18 + breath * 0.5, -twist * 0.7, -roll * 0.2 - sway * 1.5);
    this.#bend("Spine1", lean * 0.15 + breath * 0.7, -twist * 0.8, -roll * 0.15 - sway);
    this.#bend(
      "Spine2",
      lean * 0.1 + breath * 0.9 - 2 * idle - chest * loose,
      -twist * 0.7,
      -roll * 0.1 + s * 1.5 * go,
    );
    // The arms swing against the legs, and are bent for running.
    const swing = c * mix(20, 38, r) * go;
    const armL = -swing + mix(0, 8, r) * go;
    const armR = swing + mix(0, 8, r) * go;
    const elbow = mix(12, mix(20, 84, r), go) - 14 - 8.4 * idle;
    const down = low * loose;
    const back = 5 * loose;
    const out = 13 * idle + 10 * go - mix(0, 6, r) * go - down - (5 + arms) * loose;
    this.#bend("LeftShoulder", 0, armL * 0.12 + back, breath * 0.8 - down);
    this.#bend("RightShoulder", 0, -armR * 0.12 - back, -breath * 0.8 + down);
    const hang = mix(2 * breath * idle, (3 + 0.6 * breath) * idle + 2 * go, loose) - 4 * r * go;
    this.#bend("LeftArm", armL + hang + behind[1] * loose, 8 * r * go, -out + sway);
    this.#bend("RightArm", armR + hang + behind[0] * loose, -8 * r * go, out + sway);
    // An arm that swings forward bends a little more.
    const drop = (arm: number) => (17 * idle + (34 - 0.3 * Math.max(0, -arm)) * go) * loose;
    this.#bend(
      "LeftForeArm",
      drop(armL) + straight[1] * loose - elbow + armL * 0.32 * r * go,
      mix(0, 24, r) * go,
      0,
    );
    this.#bend(
      "RightForeArm",
      drop(armR) + straight[0] * loose - elbow + armR * 0.32 * r * go,
      mix(0, -24, r) * go,
      0,
    );
    this.#bend("LeftHand", -6 * r * go, 0, 0);
    this.#bend("RightHand", -6 * r * go, 0, 0);
    this.#look(dt, idle, go);
    const tilt = lean * 0.98 + 2 * go;
    this.#bend(
      "Neck",
      -tilt * 0.4 + this.#head.pitch * 0.4 - breath * 0.5 + (chest - chin) * 0.4 * loose,
      this.#head.yaw * 0.4 + twist * 0.6,
      -roll * 0.35,
    );
    this.#bend(
      "Head",
      -tilt * 0.45 +
        this.#head.pitch * 0.6 -
        breath * 0.6 +
        (chest - chin) * 0.6 * loose +
        Math.cos(p * 2 * TURN) * 1.2 * r * go,
      this.#head.yaw * 0.6 + twist * 0.6,
      -roll * 0.3 + sway * 1.6,
    );
    this.#feel(dt, fast);
    this.#hands(r, go, loose);
    for (const [joint, [x, y, z]] of this.#drawn) this.#add(joint, x, y, z, own);
    this.over?.pose(this.#add, dt);
    this.acro?.pose(dt);
    this.#stand(dt, sway + Math.sign(likes) * own, s, r, go, fast);
    if (this.reach.much > 0) this.#arm();
    if (this.over) {
      this.#body.group.updateMatrixWorld(true);
      this.over.hold(dt);
    }
    if (this.acro) {
      this.#body.group.updateMatrixWorld(true);
      this.acro.hold(dt);
    }
    this.#body.soften();
    this.#body.group.updateMatrixWorld(true);
    this.#hair(dt);
  }

  #look(dt: number, idle: number, go: number) {
    const g = this.#gaze;
    g.next -= dt;
    const to = this.mood.look;
    if (g.next < 0) {
      g.next = 0.7 + Math.random() * 2.4;
      const k = to ? 0.12 : 1;
      g.toX = (Math.random() * 2 - 1) * 0.8 * k;
      g.toY = (Math.random() * 2 - 1) * 0.35 * k;
    }
    const quick = 1 - Math.exp(-dt * 22);
    g.x += (g.toX - g.x) * quick;
    g.y += (g.toY - g.y) * quick;
    const h = this.#head;
    const k = 1 - Math.exp(-dt * 5);
    h.yaw += ((to?.[0] ?? 0) + g.x * 9 * idle + clamp(this.#turn * 12, -28, 28) * go - h.yaw) * k;
    h.pitch += ((to?.[1] ?? 0) - h.pitch) * k;
    const x = (to ? (to[0] - h.yaw) * 0.0035 : 0) + g.x * 0.045;
    const y = (to ? (h.pitch - to[1]) * 0.003 : 0) + g.y * 0.045;
    this.#body.look(clamp(x, -0.09, 0.09), clamp(y, -0.06, 0.06));
  }

  #feel(dt: number, fast: number) {
    this.#nextBlink -= dt;
    if (this.#nextBlink < 0) {
      this.#blink = 1;
      this.#nextBlink = Math.random() < 0.15 ? 0.22 : 1.8 + Math.random() * 3.2;
    }
    this.#blink = Math.max(0, this.#blink - dt * 7.5);
    // The lids of a calm eye rest a little down.
    const lid = Math.max(0.13, Math.max(0, Math.sin(this.#blink * Math.PI)) ** 0.7);
    this.#body.shape("blinkL", lid);
    this.#body.shape("blinkR", lid);
    const f = this.#face;
    const calm = this.#stance.smile;
    const k = 1 - Math.exp(-dt * 9);
    f.smile += (calm + this.mood.smile * (1.2 - calm) - f.smile) * k;
    f.focus += (this.mood.focus + 0.25 * fast - f.focus) * k;
    f.wide += (this.mood.wide - f.wide) * k;
    for (const name of ["smile", "focus", "wide"] as const) this.#body.shape(name, f[name]);
  }

  #hands(r: number, go: number, loose: number) {
    for (const s of SIDES) {
      const { across, along } = this.#fingers[s] as { across: Vector3; along: Vector3 };
      const much = s === "Right" ? this.reach.much : 0;
      const open = much * this.reach.open;
      const point = much - open;
      const hang = (name: string, axis: Vector3, angle: number) =>
        this.#body
          .joint(name)
          .quaternion.setFromAxisAngle(axis, angle)
          .slerp(this.#hangs[name] as Quaternion, loose * (1 - much));
      for (const [finger, more] of Object.entries(FINGERS)) {
        const calm = mix(12, 18, r * go) + more;
        const rest = mix(calm, mix(18, 42, r), go);
        const bend = mix(mix(rest, finger === "Index" ? 2 : 62, point), 4, open);
        for (let i = 1; i < 4; i++) hang(`${s}Hand${finger}${i}`, across, bend * DEG);
      }
      const thumb = mix(6, 14, Math.max(point, r * go)) * (s === "Left" ? DEG : -DEG);
      for (let i = 1; i < 4; i++) hang(`${s}HandThumb${i}`, along, thumb);
    }
  }

  /** The lowest shoe stands on the ground, and between two steps of a run both are in the air. */
  #stand(dt: number, sway: number, s: number, r: number, go: number, fast: number) {
    const hips = this.#body.joint("Hips");
    const { group } = this.#body;
    hips.position.set(0, this.#hipHigh, 0);
    group.updateMatrixWorld(true);
    const ground = v1.setFromMatrixPosition(group.matrixWorld).y;
    let low = 9;
    for (const [bone, sole] of this.#soles)
      low = Math.min(low, (bone.localToWorld(v2.copy(sole)).y - ground) / this.#tall);
    const air = r * go * Math.max(0, -Math.cos((this.#phase * 2 - 0.12) * TURN)) * mix(0.045, 0.075, fast);
    this.#sink += (air - low - this.#sink) * (this.#started ? 1 - Math.exp(-dt * mix(14, 40, go)) : 1);
    this.#started = true;
    const seat = this.over?.seat;
    if (seat !== undefined) this.#sink = seat - this.#hipHigh;
    // The shoes leave the ground at once, and not softly like on a step.
    const jump = this.over?.air ?? 0;
    hips.position.set(sway * 0.018 - s * 0.012 * go, this.#hipHigh + this.#sink + jump, 0);
    this.acro?.place(hips.position);
  }

  /** Turns a bone so that `from`, a direction of the resting body, points along `to` in the world. */
  #aim(bone: Bone, from: Vector3, to: Vector3, much: number) {
    (bone.parent as Bone).getWorldQuaternion(q1).invert();
    q2.setFromUnitVectors(v3.copy(from).normalize(), v4.copy(to).applyQuaternion(q1).normalize());
    bone.quaternion.slerp(q2, much);
    bone.updateMatrixWorld(true);
  }
  /** Brings the tip of the right hand to where it reaches. */
  #arm() {
    const b = this.#body;
    const [shoulder, elbow, hand] = [b.joint("RightArm"), b.joint("RightForeArm"), b.joint("RightHand")];
    b.group.updateMatrixWorld(true);
    const long = (from: string, to: string) => b.at(to).clone().sub(b.at(from)).multiplyScalar(this.#tall);
    const upper = long("RightArm", "RightForeArm");
    const lower = long("RightForeArm", "RightHand");
    const palm = long("RightHand", "RightHandIndex3").multiplyScalar(1.25);
    const from = shoulder.getWorldPosition(new Vector3());
    const { to, much } = this.reach;
    const wrist = to.clone().sub(to.clone().sub(from).setLength(palm.length()));
    const way = wrist.sub(from);
    const [u, l] = [upper.length(), lower.length()];
    const far = clamp(way.length(), 0.12, (u + l) * 0.985);
    way.normalize();
    // The elbow hangs down, and a little out.
    const cos = clamp((u * u + far * far - l * l) / (2 * u * far), -1, 1);
    const facing = b.group.getWorldQuaternion(new Quaternion());
    const pole = new Vector3(-0.7, -1, -0.2).applyQuaternion(facing);
    pole.addScaledVector(way, -pole.dot(way)).normalize();
    const bend = way
      .clone()
      .multiplyScalar(u * cos)
      .addScaledVector(pole, u * Math.sqrt(1 - cos * cos));
    const end = way.clone().multiplyScalar(far).add(from);
    this.#aim(shoulder, upper, bend, much);
    this.#aim(elbow, lower, end.clone().sub(elbow.getWorldPosition(new Vector3())), much);
    this.#aim(hand, palm, to.clone().sub(hand.getWorldPosition(new Vector3())), much);
  }

  /** The hair swings behind the head: every lock is a weight on a spring. */
  #hair(dt: number) {
    const pull = (-7 + this.mood.lift * 30) * 0.25;
    for (const h of this.#locks) {
      h.bone.quaternion.identity();
      h.bone.updateMatrixWorld(true);
      const root = v1.setFromMatrixPosition(h.bone.matrixWorld);
      const rest = v2.copy(h.along).transformDirection(h.bone.matrixWorld).multiplyScalar(h.long).add(root);
      // After a jump to another place it starts over.
      if (!h.tip || h.tip.distanceToSquared(rest) > 1) {
        h.tip = rest.clone();
        h.speed.set(0, 0, 0);
        continue;
      }
      const n = Math.max(1, Math.ceil(dt / 0.012));
      for (let i = 0; i < n; i++) {
        const force = v3.copy(rest).sub(h.tip).multiplyScalar(h.stiff).addScaledVector(h.speed, -9);
        force.y += pull;
        h.speed.addScaledVector(force, dt / n);
        h.tip.addScaledVector(h.speed, dt / n);
        h.tip.sub(root).setLength(h.long).add(root);
      }
      h.bone.getWorldQuaternion(q1).invert();
      q2.setFromUnitVectors(h.along, v3.copy(h.tip).sub(root).normalize().applyQuaternion(q1));
      const angle = 2 * Math.acos(clamp(Math.abs(q2.w), 0, 1));
      if (angle > h.most) q2.slerp(q3.identity(), 1 - h.most / angle);
      h.bone.quaternion.copy(q2);
      h.bone.updateMatrixWorld(true);
    }
  }
}
const [v1, v2, v3, v4] = [new Vector3(), new Vector3(), new Vector3(), new Vector3()];
const e1 = new Euler();
const [q1, q2, q3] = [new Quaternion(), new Quaternion(), new Quaternion()];
