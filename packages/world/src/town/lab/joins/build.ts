import * as T from "three";
import type { Made, Task } from "../data";
import { type Form, SIZE } from "../glass";
import { type Atom, atoms, formOf, type Goal, goals, Ladder, type Rung } from "./goals";
import { type Drawn, ease, mix, type Now, type Sounds, type Stage, Stone, V, type View, WALL } from "./stage";

const LINE = -23.625;
/** Where the three stones lie, and where the molecule hangs, in an upright picture and in one on its side. */
const PLACES = {
  up: { stones: { H: -3.72, O: -1.86, C: 0 }, middle: V(-1.75, 3.95, -26.6), size: 1.42 },
  wide: { stones: { H: -5.58, O: -1.86, C: 1.86 }, middle: V(-1.86, 3.35, -26.6), size: 1.5 },
} as const;
const KINDS = ["H", "O", "C"] as const;
/** Seconds: an atom on its way, how long what went wrong is told, and how long a finished molecule stays. */
const FLIES = 1.15;
const SAYS = 3.6;
const STAYS = 11;
/** One round of the first move, that a pale atom shows until somebody makes it. */
const SHOWN = 3.8;

interface Flight {
  atom: Atom;
  /** Which part it becomes, or null when there is no place for it: then it turns back. */
  part: number | null;
  from: T.Vector3;
  t: number;
}

/**
 * Before the wall of the elements: a molecule with empty places hangs in the air, and three stones on the ground give
 * atoms. Whoever stands on a stone sends its atom, and it takes hold of a free hand.
 */
export class Build implements Stage {
  readonly ground = new T.Group();
  readonly quiet = "wall";
  /** The three that wait on the stones. */
  readonly lit = KINDS;
  readonly #ladder: Ladder;
  #rung: Rung | null = null;
  readonly #stones: Record<Atom, Stone>;
  readonly #sound: (name: Sounds) => void;
  #got: boolean[] = [];
  #fly: Flight | null = null;
  /** The stone that somebody stands on. */
  #on: Atom | null = null;
  /** Seconds since the molecule is finished, and since this one came. */
  #done = -1;
  #came = 0;
  /** What it says for a while instead of what it asks. */
  #own: { name: string; text: string; left: number } | null = null;
  #missed = false;
  #hints = 0;
  /** Since when nothing was done, in seconds. */
  #idle = 0;
  #flash = -1;
  #up = true;
  /** How much of the stones is there: none while the atoms come from the wall. */
  #seen = 1;
  #made: Made[] = [];

  constructor(sound: (name: Sounds) => void, ladder = new Ladder()) {
    this.#sound = sound;
    this.#ladder = ladder;
    const { stones } = PLACES.up;
    const stone = (k: Atom) => new Stone(atoms[k].colour, stones[k], LINE);
    this.#stones = { H: stone("H"), O: stone("O"), C: stone("C") };
    this.ground.add(...KINDS.map((k) => this.#stones[k].mesh));
    this.#fresh();
  }
  get #goal(): Goal {
    return goals.find((g) => g.id === this.#rung?.goal) ?? goals[0];
  }
  /** The first place that is still empty. */
  get #empty(): number {
    return this.#got.indexOf(false);
  }
  /** One is through with it. What comes after it may be somewhere else. */
  #next() {
    this.#ladder.next();
    if (this.#mine) this.#fresh();
  }
  #clock = 0;
  readonly goal = WALL;
  get open() {
    return this.#mine;
  }
  get #mine() {
    return this.#ladder.now.from === "stones";
  }
  #fresh() {
    if (this.#mine) this.#rung = this.#ladder.now;
    this.#got = this.#goal.parts.map(() => false);
    this.#done = -1;
    this.#came = this.#idle = this.#hints = 0;
    this.#missed = false;
    this.#own = null;
  }
  holds(x: number, z: number, was: boolean) {
    const more = was ? 1 : 0;
    return this.#mine && Math.abs(x + 1.86) < 5.6 + more && z < -19.2 + more && z > -28;
  }
  view(up: boolean): View {
    return up
      ? { foot: [-1.8, -20.1], yaw: 3, back: 7, high: 2.6, to: [-1.65, 2.3, -26.6], fov: 58 }
      : { foot: [-1.6, -20.6], yaw: 6, back: 6, high: 2.3, to: [-1.56, 2.5, -26.6], fov: 44 };
  }
  begin() {
    this.#idle = 0;
    // Whoever comes back finds something to do.
    if (this.#rung !== this.#ladder.now) this.#fresh();
    else if (this.#done >= 0) this.#next();
  }
  says(): Task {
    const goal = this.#goal;
    const asks = { id: goal.id, missed: this.#missed, hints: this.#hints };
    const ready = !!this.#on && !this.#fly;
    if (this.#own) return { name: this.#own.name, text: this.#own.text, act: "send", ready, asks };
    if (this.#done >= 0) return { name: goal.name, text: goal.text, act: "send", ready };
    const want = goal.parts[this.#empty]?.atom ?? goal.middle;
    const some = this.#got.some(Boolean);
    const name = some ? goal.left : goal.ask;
    const text =
      this.#on === want
        ? `לוחצים על הכפתור, וה${atoms[want].name} יוצא לדרך.`
        : some
          ? "נעמדים על האבן שמאירה."
          : `${goal.free}. נעמדים על האבן שמאירה.`;
    return { name, text, act: "send", ready, asks };
  }
  act() {
    const atom = this.#on;
    if (!atom || this.#fly) return;
    const at = this.#goal.parts.findIndex((p, i) => p.atom === atom && !this.#got[i]);
    this.#fly = { atom, part: at < 0 ? null : at, from: this.#over(atom, true), t: 0 };
    this.#own = null;
    this.#idle = 0;
    this.#sound("throw");
  }
  hint() {
    if (this.#done >= 0) return;
    this.#hints++;
    // The first move is shown again at once, and from the second hint on the way to the stone too.
    this.#idle = SHOWN * 2;
    this.#own = null;
    this.#sound("tap");
  }
  made() {
    return this.#made;
  }

  /** Where the atom over a stone waits: above the head of whoever stands there. */
  #over(k: Atom, here: boolean) {
    const { x, z } = this.#stones[k].mesh.position;
    return V(x, here ? 1.95 : 0.95, z);
  }
  #lift: Record<Atom, number> = { H: 0, O: 0, C: 0 };

  step({ dt, her, up, calm, on, here, near }: Now, { list, dots, tags }: Drawn) {
    this.#clock += dt;
    const { stones, middle, size } = PLACES[up ? "up" : "wide"];
    if (up !== this.#up) this.#up = up;
    this.#made = [];
    const goal = this.#goal;
    const S = size * goal.size;
    this.#came += on > 0 ? dt : 0;
    this.#idle += dt;
    this.#seen += ((this.#mine ? 1 : 0) - this.#seen) * (1 - Math.exp(-dt * 3));
    const time = this.#came;
    this.#on = null;
    for (const k of KINDS) {
      this.#stones[k].place(stones[k], LINE);
      if (here && this.#stones[k].has(her)) this.#on = k;
    }
    if (this.#own) {
      this.#own.left -= dt;
      if (this.#own.left <= 0) this.#own = null;
    }
    const finished = this.#done >= 0;
    if (finished) {
      this.#done += dt;
      // One goes on when one has read it, or walks off the stone.
      if (this.#mine && !this.#fly && !this.#own && (this.#done > STAYS || (this.#done > 4 && !this.#on)))
        return this.#next();
    }
    const want = finished ? null : (goal.parts[this.#empty]?.atom ?? null);

    // ---- the stones, and the atom that waits over each
    KINDS.forEach((k, i) => {
      const mine = this.#on === k;
      // From afar all of them call, for it is only said where to go.
      const calls = near || (here && k === want && !mine);
      const beat = calm ? 0.6 : 0.5 + 0.5 * Math.sin(this.#clock * 3.2);
      this.#stones[k].set(
        mine ? 1 : calls ? 0.55 + 0.45 * beat : 0,
        calls && !calm ? (this.#clock * 0.55) % 1 : -1,
        // From far only a thin line, a part of the ground.
        this.#seen * mix(0.35, k === want || mine || !here ? 1 : 0.6, on),
      );
      this.#lift[k] += ((mine ? 1 : 0) - this.#lift[k]) * (1 - Math.exp(-dt * 9));
      const at = this.#over(k, false);
      at.y += this.#lift[k] + (calm ? 0 : 0.05 * Math.sin(time * 1.6 + i * 2));
      const away =
        this.#fly?.atom === k
          ? 1 - ease(0.8, 1, this.#fly.t / (FLIES * (this.#fly.part === null ? 1.9 : 1)))
          : 0;
      const show = on * (1 - away) * (k === want || mine || finished ? 1 : 0.62);
      const s = up ? 0.66 : 0.72;
      list.push({ shape: single(k), at, turn: flat, size: s, show, blur: 1 - on, deep: 0, light: 1 });
      tags.push({ name: k, at, far: 0.3, show, over: SIZE[k] ? (SIZE[k] ?? 0) * s + 0.2 : 0.3 });
    });

    // ---- the molecule with its empty places
    const comes = calm ? 1 : ease(0, 0.9, time);
    const turn = calm
      ? flat
      : new T.Quaternion().setFromEuler(
          new T.Euler(0, finished ? 0.5 * Math.sin(this.#done * 0.9) : 0.1 * Math.sin(time * 0.7), 0),
        );
    const mid = middle.clone();
    if (!calm) mid.y += 0.06 * Math.sin(time * 1.1) + 0.5 * (1 - comes);
    const place = (i: number) => {
      const [x, y, z] = goal.parts[i]?.at ?? [0, 0, 0];
      return V(x, y, z).applyQuaternion(turn).multiplyScalar(S).add(mid);
    };
    list.push({
      shape: formOf(goal, this.#got),
      at: mid,
      turn,
      size: S,
      show: on * comes,
      blur: 1 - on * comes,
      deep: 0,
      light: 1 + (this.#flash >= 0 ? 1.4 * (1 - ease(0, 0.9, this.#flash)) : 0),
    });
    goal.parts.forEach(({ atom }, i) => {
      if (this.#got[i]) return;
      const at = place(i);
      const next = i === this.#empty;
      const beat = next && !calm ? 0.8 + 0.2 * Math.sin(time * 3.2) : next ? 1 : 0.7;
      list.push({
        shape: single(atom),
        at,
        turn,
        size: S * 1.04,
        show: on * comes * beat,
        blur: 0,
        deep: 0,
        light: -1,
      });
      tags.push({ name: atom, at, far: 0, show: on * comes * beat * 0.9, over: 0 });
    });

    // ---- the way of the next atom: dots that run from its stone to its place, and the first move, shown by a pale one
    const part = this.#empty;
    if (want && here && !this.#fly) {
      const [a, b] = [this.#over(want, this.#on === want), place(part)];
      const N = 13;
      for (let i = 0; i < N; i++) {
        const k = (i + (calm ? 0.5 : (time * 0.9) % 1)) / N;
        dots.push({
          at: arc(a, b, k),
          size: 0.05,
          colour: atoms[want].colour,
          show: on * comes * 0.75 * ease(0, 0.18, k) * (1 - ease(0.82, 1, k)),
        });
      }
      const shows = !this.#got.some(Boolean) || this.#idle > SHOWN * 2;
      const r = calm ? 0.42 : ((time - 0.7) % SHOWN) / SHOWN;
      if (shows && r > 0) {
        const k = calm ? 0.55 : ease(0.05, 0.45, r);
        const at = arc(a, b, k);
        const show = on * 0.85 * ease(0, 0.1, r) * (calm ? 1 : 1 - ease(0.62, 0.78, r));
        list.push({
          shape: single(want),
          at,
          turn: flat,
          size: mix(0.66, S, k),
          show,
          blur: 0.25,
          deep: 0,
          light: 0.8,
        });
      }
      // Whoever needs more help sees the way on the ground too.
      if (this.#on !== want && (this.#hints > 1 || this.#idle > 14)) {
        const goes = this.#over(want, false);
        for (let i = 0; i < 9; i++) {
          const k = (i + (calm ? 0.5 : (time * 1.1) % 1)) / 9;
          dots.push({
            at: V(mix(her.x, goes.x, k), 0.12, mix(her.z, goes.z, k)),
            size: 0.07,
            colour: [1, 0.92, 0.72],
            show: on * ease(0.05, 0.25, k) * (1 - ease(0.85, 1, k)),
          });
        }
      }
    }

    // ---- an atom on its way
    const f = this.#fly;
    if (f) {
      f.t += dt;
      const free = f.part === null;
      const to = free
        ? mid.clone().add(V(f.from.x < mid.x ? -1.15 * S : 1.15 * S, 0.2, 0.3))
        : place(f.part ?? 0);
      const all = FLIES * (free ? 1.9 : 1);
      const k = Math.min(1, f.t / all);
      // There and back again, when nobody has a hand for it.
      const go = free ? Math.sin(Math.PI * k) * 0.94 : ease(0, 1, k) * 0.35 + k * k * 0.65;
      const at = arc(f.from, to, go);
      const s = mix(0.66, S, Math.min(1, go * 1.15));
      const ahead = to.clone().sub(arc(f.from, to, Math.max(0, go - 0.06)));
      const reach = new T.Quaternion().setFromUnitVectors(
        V(0, 1, 0),
        (ahead.length() < 0.01 ? V(0, 1, 0) : mid.clone().sub(at)).normalize(),
      );
      list.push({
        shape: reaching(f.atom),
        at,
        turn: reach,
        size: s,
        show: on,
        blur: 0,
        deep: 0,
        light: 1.15,
      });
      for (let i = 1; i < 12; i++) {
        const q = go - i * 0.022;
        if (q > 0 && !(free && k > 0.5))
          dots.push({
            at: arc(f.from, to, q),
            size: 0.09 - i * 0.005,
            colour: atoms[f.atom].colour,
            show: on * 0.6 * (1 - i / 12),
          });
      }
      if (k >= 1) this.#lands(f);
    }

    // ---- something was taken hold of: a short light, and a larger one when nothing is missing any more
    if (this.#flash >= 0) {
      this.#flash += dt;
      const e = this.#flash / (finished ? 1.5 : 0.8);
      if (e > 1) this.#flash = -1;
      else if (!calm)
        for (let i = 0; i < (finished ? 30 : 12); i++) {
          const w = i * 2.399;
          const far = S * (0.3 + (finished ? 1.7 : 0.7) * (1 - (1 - e) ** 3)) * (0.7 + 0.3 * ((i * 7) % 5));
          dots.push({
            at: this.#where
              .clone()
              .add(V(Math.cos(w) * far * 0.6, Math.sin(w) * far * 0.6 - (finished ? e * e * 0.7 : 0), 0.2)),
            size: 0.05 + 0.02 * (i % 3),
            colour: i % 3 ? [0.9, 0.97, 1] : atoms[goal.middle].colour,
            show: on * (1 - e),
          });
        }
    }
    if (finished) {
      const show = on * ease(0.3, 1.2, this.#done);
      this.#made = [{ name: goal.id, at: mid, far: S * 1.3, show }];
    }
  }
  #where = V(0, 0, 0);
  #lands(f: Flight) {
    this.#fly = null;
    this.#idle = 0;
    const goal = this.#goal;
    const { name } = atoms[f.atom];
    const { middle, size } = PLACES[this.#up ? "up" : "wide"];
    if (f.part === null) {
      const full = this.#done >= 0;
      this.#missed ||= !full;
      const want = atoms[goal.parts[this.#empty]?.atom ?? goal.middle].name;
      this.#own = {
        name: full ? "אין יד פנויה" : `כאן חסר ${want}`,
        text: `ה${name} חוזר לאבן שלו.`,
        left: SAYS,
      };
      return this.#sound("tap");
    }
    this.#got[f.part] = true;
    this.#flash = 0;
    const [x, y, z] = goal.parts[f.part]?.at ?? [0, 0, 0];
    this.#where.copy(middle).add(V(x, y, z).multiplyScalar(size * goal.size * 0.6));
    if (this.#empty >= 0) return this.#sound("place");
    this.#where.copy(middle);
    this.#done = 0;
    this.#sound("right");
  }
}

const flat = new T.Quaternion();
const single = (k: Atom): Form => ({ atoms: [[k, 0, 0, 0]], bonds: [] });
/** An atom that stretches its hands out before it: upwards here, and turned to where it flies. */
const reaching = (k: Atom): Form => {
  const out = SIZE[k] ?? 0.3;
  const hands = k === "H" ? [0] : k === "O" ? [-0.16, 0.16] : [-0.3, -0.1, 0.1, 0.3];
  return {
    atoms: [[k, 0, 0, 0], ...hands.map((x): [string, number, number, number] => ["hand", x, out + 0.26, 0])],
    bonds: hands.map((_, i): [number, number, number] => [0, i + 1, 1]),
  };
};
/** From one place to another, a little upwards on the way. */
const arc = (a: T.Vector3, b: T.Vector3, k: number) =>
  a
    .clone()
    .lerp(b, k)
    .add(V(0, Math.sin(k * Math.PI) * 0.55, 0));
