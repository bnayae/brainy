import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Task } from "../lab/data";
import type { PlaceScene } from "../scene";
import type { Walk } from "../walk";
import { held, own } from "./goods";
import { otherOf, pressed } from "./helps";
import { Kit, paper } from "./kit";
import { MOMENT } from "./moment";
import { type Deed, type Language, type Pack, type Scene, type Time, times } from "./pack";
import { HARD, HINTS, Known, STEPS, Turns } from "./rounds";
import { print, SHEET } from "./sheet";
import { Choice, drawn, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";

/** The printing press, and how it is turned. The sheet hangs before it, and the circles are before the sheet. */
const AT = [-4.8, -6] as const;
const TURN = 0.42;
const [SIN, COS] = [Math.sin(TURN), Math.cos(TURN)];
const SHEET_AT = 4.78;
const ROW = 8.7;
const NEXT = 1.72;
/** So far to the side of the press, and so far before it. */
const from = (u: number, v: number) => [AT[0] + u * COS + v * SIN, AT[1] - u * SIN + v * COS] as const;
/** Where somebody stops before the circles. */
export const PRESS = from(0.75, 10);
const GOES = 1.2;
const COMES = 0.5;
const AGAIN = 2.6;
const icons: Record<Time, (c: CanvasRenderingContext2D) => void> = {
  every: (c) => {
    c.stroke(new Path2D("M19 12a7 7 0 1 1-2.100-5"));
    c.stroke(new Path2D("M17.500 3.500v4h-4"));
  },
  now: (c) => c.fill(new Path2D("M8 5.500v13l11-6.500z")),
  before: (c) => {
    c.fill(new Path2D("M19 5.500v13l-9-6.500z"));
    c.stroke(new Path2D("M6.500 6v12"));
  },
};

/** The press: it prints a picture of something that happens, and one finds the sentence that says when. */
export class Press implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #kit: Kit;
  readonly #people: T.Texture;
  #figures: HTMLCanvasElement | null = null;
  readonly #c: CanvasRenderingContext2D;
  readonly #sheet: T.Texture;
  readonly #paper = paper(...SHEET).canvas;
  readonly #icons = drawn(times.map((t) => icons[t]));
  readonly #spots: { time: Time; spot: Choice; name: Words; under: T.Vector3 }[];
  #pack: Pack | null = null;
  #known: Known | null = null;
  #round: Turns<Scene> | null = null;
  #phase: "ask" | "miss" | "right" | "done" = "ask";
  #t = 0;
  #said = true;
  #at: Time | null = null;
  #wrong: Time | null = null;
  #hints = 0;
  /** Another picture that one looks at step by step, while one's own waits. */
  readonly #example = new Example<{ scene: Scene; step: number }>();
  #looked = 0;
  #here = false;

  constructor(scene: PlaceScene, hands: Hands, people: T.Texture, walk: Walk) {
    this.#hands = hands;
    this.#people = people;
    this.#kit = new Kit(scene);
    const canvas = Object.assign(document.createElement("canvas"), { width: SHEET[0], height: SHEET[1] });
    this.#c = canvas.getContext("2d") as CanvasRenderingContext2D;
    this.#c.drawImage(this.#paper, 0, 0);
    const printed = this.#kit.painted(canvas);
    this.#sheet = printed.uniforms.map?.value as T.Texture;
    const hang = (shape: T.BufferGeometry, m: T.ShaderMaterial) => {
      const o = this.#kit.mesh(shape, m);
      o.position.set(AT[0], 0, AT[1]);
      o.rotation.y = TURN;
      this.ground.add(o);
    };
    hang(new T.PlaneGeometry(3.3, 3).translate(0, 2.42, SHEET_AT + 0.02), printed);
    const wood = this.#kit.flat("#6b4a30");
    for (const [w, h, x, y] of [
      [3.7, 0.14, 0, 3.98],
      [0.13, 4, -1.76, 2],
      [0.13, 4, 1.76, 2],
    ] as const)
      hang(new T.BoxGeometry(w, h, 0.13).translate(x, y, SHEET_AT - 0.06), wood);
    hang(
      new T.PlaneGeometry(3.3, 3).rotateY(Math.PI).translate(0, 2.42, SHEET_AT),
      this.#kit.flat("#d9cba8"),
    );
    const [bx, bz] = from(0, SHEET_AT);
    walk.boxes.push([bx, bz, TURN, 1.85, 0.12]);
    walk.solids.push([bx, bz, TURN, 1.85, 0.12, 0, 4.05]);
    this.#spots = times.map((time, i) => {
      const spot = new Choice(...from((i - 1) * NEXT, ROW), TURN);
      spot.paint(this.#icons.map, this.#icons.at(i));
      const [x, z] = from((i - 1) * NEXT, ROW + 1.2);
      const name = new Words(18);
      this.ground.add(spot.mesh, name.mesh);
      return { time, spot, name, under: new T.Vector3(x, 0.02, z) };
    });
  }
  /** The figures, before the graphics chip has them and the picture itself is let go of. */
  hold() {
    this.#figures = held(this.#people);
  }
  speaks({ id, pack }: Language) {
    if (!pack || pack === this.#pack) return;
    this.#pack = pack;
    this.#known = new Known(id, "press");
    this.#round = null;
  }
  #deed(id: string) {
    return this.#pack?.deeds.find((d) => d.id === id) as Deed;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    const [dx, dz] = [x - AT[0], z - AT[1]];
    const u = dx * COS - dz * SIN;
    const v = dx * SIN + dz * COS;
    return !!this.#pack && Math.abs(u) < 2.6 + more && v > 6.4 - more && v < 11.2 + more && (was || still);
  }
  view(up: boolean): Shot {
    return up
      ? { at: [3.1, 3.8, 11.7], to: [-2.7, 2.05, -1.3], fov: 56 }
      : { at: [1.73, 3.7, 8.9], to: [-2.7, 1.95, -1.3], fov: 51 };
  }
  share() {
    return 1;
  }
  facing(x: number, z: number) {
    const [bx, bz] = from(0, SHEET_AT);
    return Math.atan2(bx - x, bz - z);
  }
  /** What is printed now: one's own, or the example. */
  get #scene(): Scene | undefined {
    return this.#example.now?.scene ?? this.#round?.now;
  }
  #print(time: Time | null) {
    const now = this.#scene;
    const figures = this.#figures;
    if (!now || !this.#pack || !figures) return;
    const deed = this.#deed(now.deed);
    const side = figures.width / 2;
    const [column, row] = deed.at;
    print(
      this.#c,
      this.#paper,
      now.time,
      (c, x, y, s) => c.drawImage(figures, column * side, row * side, side, side, x - s / 2, y - s / 2, s, s),
      this.#pack.sentence,
      time && deed.forms[time],
    );
    this.#sheet.needsUpdate = true;
  }
  #lay() {
    const now = this.#scene;
    if (!now) return;
    const { forms } = this.#deed(now.deed);
    for (const { time, spot, name } of this.#spots) {
      spot.off = false;
      name.write(forms[time]);
    }
    this.#phase = "ask";
    this.#t = 0;
    this.#said = true;
    this.#wrong = null;
    this.#hints = 0;
    this.#print(null);
  }
  begin() {
    if (!this.#pack || !this.#known) return;
    if (!this.#round || this.#phase === "done") {
      this.#round = new Turns(this.#pack.scenes, this.#known);
      this.#lay();
    } else if (this.#phase === "right") this.#next();
    else this.#lay();
  }
  leave() {
    this.#example.close();
    this.#hands.say("");
  }
  /** How one finds the sentence of another picture, step by step. */
  example(way: Showing) {
    const round = this.#round;
    const was = this.#example.on;
    if (!round || !this.#pack) return;
    if (!was && (way !== "open" || this.#phase === "right" || this.#phase === "done")) return;
    const { scenes } = this.#pack;
    show(this.#example, way, () => {
      const scene = otherOf.press(scenes, round.now, this.#looked++);
      return scene ? STEPS.map((step) => ({ scene, step })) : [];
    });
    const { now } = this.#example;
    if (!now && !was) return;
    const hints = this.#hints;
    if (!now || !was) this.#lay();
    this.#hints = hints;
    this.#t = 0;
    if (!now) {
      for (const s of this.#spots) s.spot.off = round.missed.includes(s.time);
      return;
    }
    this.#print(now.step === 2 ? now.scene.time : null);
    this.#hands.sound(now.step === 2 ? "right" : "tap");
    if (now.step === 2) this.#hear(now.scene.time);
  }
  /** Another picture instead, one that is easier. */
  easier() {
    if (this.#example.on || !this.#round?.instead()) return;
    this.#lay();
    this.#hands.sound("tap");
  }
  #next() {
    const round = this.#round;
    if (!round) return;
    if (round.over) {
      this.#phase = "done";
      this.#t = 0;
      this.#hands.sound("right");
      this.#hands.glad();
      return;
    }
    round.next();
    this.#lay();
  }
  #whole(time: Time) {
    const now = this.#scene as Scene;
    const [a, b] = (this.#pack as Pack).sentence;
    return own(`${a}${this.#deed(now.deed).forms[time]}${b}`);
  }
  #why(time: Time) {
    const now = this.#scene as Scene;
    const { id, forms } = this.#deed(now.deed);
    return (this.#pack as Pack).seen(forms[time], time, id);
  }
  says(): Task {
    const round = this.#round as Turns<Scene>;
    const { now } = round;
    const { page } = this.#example;
    const scene = this.#scene as Scene;
    if (page) {
      const all = [
        { name: "מה קורה בציור?", text: pressed.hints[0] },
        { name: `בציור זה ${pressed.when[scene.time]}`, text: "מחפשים משפט שאומר את זה." },
        { name: this.#whole(scene.time), text: this.#why(scene.time) },
      ] as const;
      return { ...all[page.step as 0 | 1 | 2], act: "next", ready: true, example: page };
    }
    if (this.#phase === "done")
      return {
        name: "סיבוב שלם!",
        text: "עכשיו אל החברים שברחבה: מי עושה מה.",
        act: "go",
        of: "החברים",
        ready: this.#t > GOES,
      };
    if (this.#phase === "right")
      return { name: this.#whole(now.time), text: this.#why(now.time), act: "next", ready: this.#t > GOES };
    const { forms } = this.#deed(now.deed);
    const task = {
      act: this.#at ? ("pick" as const) : ("hear" as const),
      ready: true,
      heard: times.map((t) => forms[t]).join(", "),
      asks: {
        id: `${now.id}-${round.found.length}`,
        missed: round.missed.length > 0,
        hints: this.#hints,
        more: this.#hints < HINTS,
        example: true,
        easier: round.misses >= HARD && !!round.easier,
      },
    };
    if (this.#phase === "miss" && this.#wrong)
      return {
        ...task,
        name: own(forms[this.#wrong]),
        text: `${this.#why(this.#wrong)} מסתכלים שוב על הציור.`,
        act: "hear",
      };
    return {
      ...task,
      name: "מה קורה בציור?",
      text: pressed.hints[this.#hints - 1] ?? "הולכים אל המשפט שמתאים לציור, ולוחצים.",
    };
  }
  #hear(...all: Time[]) {
    const now = this.#scene;
    if (now) this.#hands.say(all.map((t) => `${now.deed}-${t}`).join(" "));
  }
  act() {
    const round = this.#round;
    if (!round) return;
    if (this.#example.on) return this.example("on");
    if (this.#phase === "done") return this.#t > GOES ? this.#hands.run(...MOMENT) : undefined;
    if (this.#phase === "right") return this.#t > GOES ? this.#next() : undefined;
    const time = this.#at;
    if (this.#phase === "miss" || !time) {
      this.#phase = "ask";
      this.#said = true;
      return this.#hear(...times);
    }
    this.#t = 0;
    this.#said = false;
    this.#print(time);
    this.#hands.sound("place");
    if (time === round.now.time) {
      round.hit();
      this.#phase = "right";
      this.#hands.sound("right");
      this.#hands.glad();
      return;
    }
    round.miss(time);
    this.#phase = "miss";
    this.#wrong = time;
    for (const s of this.#spots) if (s.time === time) s.spot.off = true;
  }
  hint() {
    if (!this.#round || this.#phase === "right" || this.#phase === "done") return;
    if (this.#example.on || this.#hints >= HINTS) return;
    this.#phase = "ask";
    this.#hints++;
    this.#hands.sound("tap");
  }
  circles() {
    return this.#here && this.#phase !== "done" && !this.#example.on
      ? this.#spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  step({ dt, her, calm, here, cam, page, free }: Now) {
    this.#here = here;
    this.#t += dt;
    const round = this.#round;
    const was = this.#at;
    const shown = this.#example.now;
    this.#at = null;
    const near = !!this.#pack && Math.hypot(her.x - PRESS[0], her.z - PRESS[1]) < 22;
    for (const { time, spot, name, under } of this.#spots) {
      const inside = here && !shown && this.#phase !== "done" && !spot.off && spot.has(her);
      if (inside) this.#at = time;
      spot.shown = near && (here ? this.#phase !== "done" : free);
      // Only an example shows which one it is.
      spot.calls = here && shown?.step === 2 && time === shown.scene.time;
      spot.step(dt, inside, calm);
      name.shown = here && this.#phase !== "done";
      name.step(dt, under, cam, page, calm);
    }
    if (!here || shown) return;
    if (this.#phase === "right" && this.#t > GOES && !this.#at) this.#next();
    if (this.#phase === "miss" && (this.#at || this.#t > 5)) this.#phase = "ask";
    // The sentence goes from the sheet again, for another try.
    if (this.#wrong && this.#phase !== "right" && this.#t > AGAIN) {
      this.#wrong = this.#phase === "miss" ? this.#wrong : null;
      if (!this.#wrong) this.#print(null);
    }
    if (!this.#said && this.#t > COMES) {
      this.#said = true;
      const time = this.#phase === "right" ? round?.now.time : this.#wrong;
      if (time) this.#hear(time);
    }
    // Whoever steps into a circle hears its sentence.
    else if (this.#phase === "ask" && this.#at && this.#at !== was) this.#hear(this.#at);
  }
  dispose() {
    this.#kit.dispose();
    this.#icons.map.dispose();
    for (const { name } of this.#spots) name.dispose();
  }
}
