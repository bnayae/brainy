import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import type { Player } from "../../characters";
import type { Task } from "../lab/data";
import type { PlaceScene } from "../scene";
import { Goods, held, own, pictureOf } from "./goods";
import { Kit } from "./kit";
import { GOODS, type Language, type Pack, type Story, type Thing } from "./pack";
import { fresh, HINTS, STEPS } from "./rounds";
import { Choice, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import { askOf, clipOf, Telling } from "./story";

/** The door of the library: its middle, and half of how wide it is. */
const DOOR = [0, -28.6] as const;
const HALF = 1.12;
const HIGH = 2.72;
/** The circles before it, and where whoever tells the story stands. */
const X = [-1.3, 1.3] as const;
const Z = -23.4;
export const TELLS = [1.75, -26.5] as const;
/** Where somebody stops before the circles. */
export const STORIES = [0, -21.2] as const;
const DOTS = [560, 680] as const;
/** Seconds: how long the door takes, until the story speaks, and until the button goes on. */
const SWING = 0.45;
const SPEAKS = 0.5;
const GOES = 0.9;
const COMES = 2.4;
/** Which story was told first the last time. */
/** How fast whoever tells comes back to the door, in metres a second. */
const RUNS = 4.6;
const KEY = "brainy.stories";

const ease = (k: number) => T.MathUtils.smootherstep(k, 0, 1);
type Ink = CanvasRenderingContext2D;

/** The inside of the library: light, and books on both sides. */
function inside(c: Ink) {
  const [w, h] = DOTS;
  const g = c.createRadialGradient(w / 2, h * 0.48, 20, w / 2, h * 0.5, h * 0.72);
  g.addColorStop(0, "#fff6d4");
  g.addColorStop(0.45, "#ffd58a");
  g.addColorStop(1, "#b5652c");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  const books = ["#8f3f35", "#2c6a74", "#a9762a", "#4a3f7a", "#5c7040"];
  for (let j = 0; j < 5; j++) {
    const y = 118 + j * 128;
    for (const x of [0, w - 104]) {
      for (let i = 0; i < 5; i++) {
        const high = 66 + ((i * 17 + j * 11) % 26);
        c.fillStyle = books[(i * 3 + j + (x ? 2 : 0)) % 5] as string;
        c.fillRect(x + 4 + i * 20, y - high, 17, high);
        c.strokeStyle = "rgba(50,28,16,.55)";
        c.lineWidth = 2;
        c.strokeRect(x + 4 + i * 20, y - high, 17, high);
      }
      c.fillStyle = "#6b3d1e";
      c.fillRect(x, y, 104, 11);
    }
  }
}
/** One half of the door, as it is painted on the library. */
function leaf(c: Ink, w: number, h: number) {
  const g = c.createLinearGradient(0, 0, w, h);
  g.addColorStop(0, "#cf7f98");
  g.addColorStop(1, "#d98d92");
  c.fillStyle = g;
  c.fillRect(0, 0, w, h);
  c.strokeStyle = "#4d2030";
  c.lineWidth = 10;
  c.strokeRect(0, 0, w, h);
  c.lineWidth = 4;
  c.strokeStyle = "rgba(77,32,48,.45)";
  c.strokeRect(34, 36, w - 68, h - 72);
  c.fillStyle = "#c9a06a";
  c.strokeStyle = "#3a2018";
  c.lineWidth = 5;
  c.beginPath();
  c.roundRect(w - 46, h * 0.44, 20, h * 0.17, 9);
  c.fill();
  c.stroke();
}

/**
 * The library: somebody tells a story there, and one sees it in the open door. It goes on where one chooses, and in the
 * end one tells what happened.
 */
export class Library implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #kit: Kit;
  readonly #goods: T.Texture;
  #pictures: HTMLCanvasElement | null = null;
  readonly #c: Ink;
  readonly #page: T.Texture;
  readonly #leaves: T.Mesh[] = [];
  readonly #spots: { spot: Choice; name: Words; thing: Goods; of: Thing | null }[];
  readonly #says = new Words(18);
  readonly #shade: T.Mesh;
  #pack: Pack | null = null;
  #telling: Telling | null = null;
  /** The stories, in another order each time. */
  #order: readonly Story[] = [];
  #next = 0;
  #phase: "turn" | "tell" | "miss" | "right" | "done" = "turn";
  #t = 0;
  #said = false;
  #at = -1;
  #hints = 0;
  /** Another question, which one looks at step by step while the one about the story waits. */
  readonly #example = new Example<{ step: number }>();
  #here = false;
  /** From 0, the door is shut, to 1. */
  #open = 0;
  #drawn = "";
  #guest: Player | null = null;
  /** Where whoever tells is, while they have something else to do. Then they run back. */
  lent: readonly [x: number, z: number] | null = null;
  #from: [x: number, z: number] = [...TELLS];
  #turn = 0;

  constructor(scene: PlaceScene, hands: Hands, goods: T.Texture, shade: T.Mesh) {
    this.#hands = hands;
    this.#goods = goods;
    this.#kit = new Kit(scene);
    const canvas = Object.assign(document.createElement("canvas"), { width: DOTS[0], height: DOTS[1] });
    this.#c = canvas.getContext("2d") as Ink;
    inside(this.#c);
    this.#page = new T.CanvasTexture(canvas);
    this.#page.colorSpace = T.NoColorSpace;
    this.#page.anisotropy = 8;
    // It shines by itself, and no shadow of the street falls in there.
    const room = new T.Mesh(
      new T.PlaneGeometry(2 * HALF, HIGH),
      new T.ShaderMaterial({
        uniforms: { map: { value: this.#page } },
        vertexShader:
          "varying vec2 q;void main(){q=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform sampler2D map;varying vec2 q;void main(){gl_FragColor=vec4(texture2D(map,q).rgb,1.);}",
      }),
    );
    room.position.set(DOOR[0], HIGH / 2 + 0.12, DOOR[1]);
    this.ground.add(room);
    const wood = Object.assign(document.createElement("canvas"), { width: 240, height: 580 });
    leaf(wood.getContext("2d") as Ink, 240, 580);
    const painted = this.#kit.painted(wood);
    for (const side of [-1, 1]) {
      // Its handle is on the side that opens.
      const shape = new T.PlaneGeometry(HALF, HIGH);
      if (side > 0) {
        const uv = shape.getAttribute("uv");
        for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
      }
      const half = this.#kit.mesh(shape.translate((-side * HALF) / 2, 0, 0), painted);
      half.position.set(DOOR[0] + side * HALF, HIGH / 2 + 0.12, DOOR[1] + 0.04);
      this.#leaves.push(half);
      this.ground.add(half);
    }
    this.#spots = X.map((x) => ({
      spot: new Choice(x, Z),
      name: new Words(18),
      thing: new Goods(goods, [x, Z]),
      of: null,
    }));
    for (const { spot, name, thing } of this.#spots) {
      spot.lies = true;
      this.ground.add(spot.mesh, name.mesh, thing.mesh);
    }
    this.#shade = shade;
    shade.position.set(TELLS[0], 0.02, TELLS[1]);
    shade.visible = false;
    this.ground.add(this.#says.mesh, shade);
  }
  /** The pictures, before the graphics chip has them and the picture itself is let go of. */
  hold() {
    this.#pictures = held(this.#goods);
  }
  welcome(guest: Player) {
    this.#guest = guest;
  }
  speaks({ pack }: Language) {
    if (!pack || pack === this.#pack) return;
    this.#pack = pack;
    this.#telling = null;
    this.#next = 0;
  }
  #thing(id: string): Thing {
    const { words, things } = this.#pack as Pack;
    return [...words, ...things].find((w) => w.id === id) as Thing;
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return !!this.#pack && Math.abs(x) < 3 + more && z < -20.2 + more && z > -27.6 && (was || still);
  }
  view(up: boolean): Shot {
    return up
      ? { at: [0, 3.5, -13.6], to: [0, 2.05, -28], fov: 56 }
      : { at: [0, 2.9, -15.6], to: [0, 1.95, -28], fov: 44 };
  }
  share() {
    return 1;
  }
  facing(x: number, z: number) {
    return Math.atan2(DOOR[0] - x, DOOR[1] - z);
  }
  /** What one sees in the door now: where it is, and before it what was found there. */
  #draw() {
    const telling = this.#telling;
    if (!telling || !this.#pictures) return;
    const known = this.#phase === "right";
    if (known ? this.#drawn === "" : this.#drawn === this.#key()) return;
    this.#drawn = known ? "" : this.#key();
    const c = this.#c;
    inside(c);
    const [w, h] = DOTS;
    const side = this.#pictures.width / GOODS[0];
    const put = (id: string, x: number, y: number, size: number) => {
      const [column, row] = this.#thing(id).at;
      c.save();
      c.shadowColor = "rgba(70,30,10,.45)";
      c.shadowBlur = 22;
      c.shadowOffsetY = 10;
      c.drawImage(
        this.#pictures as HTMLCanvasElement,
        column * side,
        row * side,
        side,
        side,
        x - size / 2,
        y - size / 2,
        size,
        size,
      );
      c.restore();
    };
    const [where, found] = telling.part.sees;
    // What is asked can't be seen until one has told it.
    if (telling.asks && !known) {
      c.fillStyle = "#8a4a1c";
      c.font = '800 340px "Rubik Variable", "Rubik", sans-serif';
      c.textAlign = "center";
      c.textBaseline = "middle";
      c.fillText("?", w / 2, h / 2 + 20);
    } else if (found) {
      put(where, w / 2 - 30, h * 0.42, 480);
      put(found, w * 0.68, h * 0.76, 270);
    } else {
      // At the beginning it is only thought of.
      c.globalAlpha = telling.at ? 1 : 0.5;
      put(where, w / 2, h / 2, 450);
      c.globalAlpha = 1;
    }
    this.#page.needsUpdate = true;
  }
  #lay() {
    const telling = this.#telling as Telling;
    const { right, wrong } = telling.story.ask.like;
    this.#spots.forEach((it, i) => {
      const id = this.#example.on ? [right, wrong][i] : telling.ways[i];
      it.of = id ? this.#thing(id) : null;
      it.spot.off = false;
      if (!it.of) return;
      it.spot.paint(this.#goods, pictureOf(it.of));
      it.thing.lay(pictureOf(it.of));
      it.name.write((this.#pack as Pack).the(it.of.word));
    });
    this.#hints = 0;
    this.#said = false;
    this.#to("turn");
  }
  #to(phase: "turn" | "tell" | "miss" | "right" | "done") {
    this.#phase = phase;
    this.#t = 0;
  }
  begin() {
    if (!this.#pack) return;
    if (!this.#telling || this.#phase === "done") return this.#starts();
    this.#said = false;
    if (this.#phase === "right") return this.#goes();
    if (this.#phase === "miss") this.#to("tell");
    this.#t = 0;
  }
  #starts() {
    const { stories } = this.#pack as Pack;
    if (this.#next % stories.length === 0) this.#order = fresh(stories, KEY, Math.random);
    const story = this.#order[this.#next++ % stories.length];
    if (!story) return;
    this.#telling = new Telling(story);
    this.#lay();
  }
  /** What is told after this. */
  #goes() {
    const telling = this.#telling as Telling;
    if (telling.asks) {
      this.#to("done");
      this.#hands.sound("right");
      this.#hands.glad();
      this.#guest?.glad();
      return;
    }
    telling.ask();
    this.#lay();
  }
  leave() {
    this.#hands.say("");
    this.example("close");
  }
  /** How one finds the answer to another question, step by step. */
  example(way: Showing) {
    const telling = this.#telling;
    const was = this.#example.on;
    if (!telling?.asks || (!was && (way !== "open" || (this.#phase !== "tell" && this.#phase !== "miss"))))
      return;
    if (!was) this.#off = this.#spots.map((s) => s.spot.off);
    show(this.#example, way, () => STEPS.map((step) => ({ step })));
    const { now } = this.#example;
    if (!now || !was) {
      const hints = this.#hints;
      this.#lay();
      this.#hints = hints;
      this.#to("tell");
      this.#said = !!now;
    }
    if (!now)
      return this.#spots.forEach((s, i) => {
        s.spot.off = !!this.#off[i];
      });
    this.#hands.sound(now.step === 2 ? "right" : "tap");
    this.#hands.say(now.step === 2 ? telling.story.ask.like.right : "");
  }
  #off: readonly boolean[] = [];
  /** The sentence that stands there now, in the language and in Hebrew, and its clip. */
  get #sentence() {
    const { asks, story, part, at } = this.#telling as Telling;
    if (this.#example.on) return { says: story.ask.like.says, means: "", clip: "" };
    return asks
      ? { says: story.ask.says, means: story.ask.means, clip: askOf(story) }
      : { says: part.says, means: part.means, clip: clipOf(story, at) };
  }
  says(): Task {
    const telling = this.#telling as Telling;
    const { asks, over, story } = telling;
    const { says, means } = this.#sentence;
    const ready = this.#t > GOES;
    const { page } = this.#example;
    if (page) {
      const { like, word, seeks } = story.ask;
      const all = [
        { name: own(like.tells), text: `ואז שואלים: ${own(like.says)}` },
        { name: own(word), text: seeks },
        { name: "נכון!", text: like.why },
      ] as const;
      return {
        ...all[page.step as 0 | 1 | 2],
        act: "next",
        ready: true,
        heard: `${like.tells} ${like.says}`,
        example: page,
      };
    }
    if (this.#phase === "done")
      return this.#next < (this.#pack as Pack).stories.length
        ? { name: "הסיפור נגמר!", text: "יש כאן עוד סיפור אחד.", act: "next", ready }
        : {
            name: "הסיפור נגמר!",
            text: "עכשיו חוזרים אל המילים שבדוכן.",
            act: "go",
            of: "הדוכן",
            ready,
          };
    if (this.#phase === "right") return { name: "נכון!", text: story.ask.why, act: "next", ready };
    // The end is told, and the question comes with the button.
    if (over && !asks) return { name: own(says), text: means, act: "next", ready: this.#t > COMES };
    const inside = this.#at >= 0;
    const [way] = telling.ways;
    const task = {
      act: inside && this.#phase === "tell" ? ("pick" as const) : ("hear" as const),
      ready: this.#phase !== "turn",
      heard: says,
      asks: {
        id: `${story.id}-${asks}-${telling.at}`,
        missed: this.#phase === "miss",
        hints: this.#hints,
        more: this.#hints < HINTS,
        example: asks,
      },
    };
    if (this.#phase === "miss")
      return { ...task, name: "עוד לא.", text: `${means} נזכרים מה קרה בסיפור.`, act: "hear" };
    return {
      ...task,
      name: asks ? "מה קרה בסיפור?" : "לאן הסיפור ממשיך?",
      text:
        this.#hints > 1
          ? asks
            ? `${story.ask.seeks} נזכרים בסוף הסיפור.`
            : means
          : this.#hints
            ? asks
              ? means
              : this.#spots
                  .filter((s) => s.of && way)
                  .map(({ of }) => `${own(of?.word ?? "")}: ${of?.means}`)
                  .join(", ")
                  .concat(".")
            : asks
              ? "הולכים אל התשובה, ולוחצים."
              : "בוחרים, והסיפור הולך לשם.",
    };
  }
  act() {
    const telling = this.#telling;
    if (!telling || this.#phase === "turn") return;
    if (this.#example.on) return this.example("on");
    if (this.#phase === "done") {
      if (this.#t < GOES) return;
      return this.#next < (this.#pack as Pack).stories.length ? this.#starts() : this.#hands.run(4.35, 5.5);
    }
    if (this.#phase === "right") return this.#t > GOES ? this.#goes() : undefined;
    if (telling.over && !telling.asks) return this.#t > COMES ? this.#goes() : undefined;
    const it = this.#spots[this.#at];
    if (this.#phase === "miss" || !it?.of) {
      this.#phase = "tell";
      this.#said = true;
      return this.#hands.say(this.#sentence.clip);
    }
    if (!telling.asks) {
      telling.go(it.of.id);
      this.#hands.sound("place");
      this.#hands.say("");
      this.#lay();
      if (telling.over) {
        this.#hands.glad();
        this.#guest?.glad();
      }
      return;
    }
    if (it.of.id === telling.story.ask.right) {
      this.#to("right");
      this.#draw();
      this.#hands.sound("right");
      this.#hands.glad();
      this.#hands.say(it.of.id);
      return;
    }
    it.spot.off = true;
    this.#to("miss");
    this.#said = false;
  }
  hint() {
    if (this.#phase !== "tell" && this.#phase !== "miss") return;
    if (this.#example.on || this.#hints >= HINTS) return;
    this.#phase = "tell";
    this.#hints++;
    this.#said = true;
    this.#hands.say(this.#sentence.clip);
  }
  circles() {
    return this.#here && !this.#example.on
      ? this.#spots.map((s) => s.spot).filter((s) => s.shown && !s.off)
      : [];
  }
  /** Between two parts of the story the door shuts and opens again, as one turns a page. */
  #swings(dt: number, calm: boolean) {
    const shut = this.#phase === "turn" && this.#telling && this.#drawn !== this.#key();
    const open = this.#here && !shut;
    const was = this.#open;
    this.#open = calm ? (open ? 1 : 0) : T.MathUtils.clamp(was + (open ? dt : -dt) / SWING, 0, 1);
    if (shut && this.#open === 0) this.#draw();
    if (this.#phase === "turn" && this.#here && !shut && this.#open === 1) this.#to("tell");
    this.#leaves.forEach((half, i) => {
      half.rotation.y = (i ? 1 : -1) * 1.9 * ease(this.#open);
    });
  }
  #key() {
    const { story, asks, at } = this.#telling as Telling;
    return `${story.id} ${asks} ${at}`;
  }
  step({ dt, her, up, calm, here, cam, page, look, free }: Now) {
    this.#here = here;
    this.#t += dt;
    const telling = this.#telling;
    const near = !!this.#pack && Math.hypot(her.x - STORIES[0], her.z - STORIES[1]) < 24;
    this.#swings(dt, calm);
    const told = telling?.over && !telling.asks;
    const was = this.#at;
    const shown = this.#example.now;
    this.#at = -1;
    const open = here && (this.#phase === "tell" || this.#phase === "miss") && !told;
    this.#spots.forEach(({ spot, name, thing, of }, i) => {
      const inside = open && !shown && !!of && !spot.off && spot.has(her);
      if (inside) this.#at = i;
      const way = open && !!of;
      // From afar one sees only that there is something to do.
      spot.shown = way || (!here && free && near);
      spot.bare = !here;
      // Only an example shows which one it is.
      spot.calls = shown?.step === 2 && of?.id === telling?.story.ask.like.right;
      spot.step(dt, inside, calm);
      thing.step(dt, { shown: way, off: spot.off, inside }, calm);
      name.shown = way;
      name.step(dt, new T.Vector3(spot.x, 0.02, spot.z + 1.1), cam, page, calm);
    });
    if (telling && here) {
      if (this.#phase === "miss" && (this.#at >= 0 || this.#t > 5)) this.#phase = "tell";
      if (!this.#said && this.#phase !== "turn" && this.#t > SPEAKS) {
        this.#said = true;
        this.#hands.say(this.#sentence.clip);
      }
      // Whoever steps into a circle hears what it is.
      else if (this.#phase === "tell" && this.#at >= 0 && this.#at !== was && this.#said)
        this.#hands.say(this.#spots[this.#at]?.of?.id ?? "");
      this.#says.write(this.#sentence.says);
    }
    this.#says.shown =
      !!telling && here && look > 0.5 && !told && (this.#phase === "tell" || this.#phase === "miss");
    this.#says.step(dt, new T.Vector3(up ? 0 : 0.4, 3.35, DOOR[1] + 1), cam, page, calm);
    this.#stands(dt, her, up, near);
  }
  #stands(dt: number, her: T.Vector3, up: boolean, near: boolean) {
    const guest = this.#guest;
    if (!guest) return;
    this.#shade.visible = near && !this.lent;
    if (this.lent) {
      this.#from = [...this.lent];
      return;
    }
    guest.group.visible = near;
    const [x, z] = TELLS;
    const way = Math.hypot(x - this.#from[0], z - this.#from[1]);
    if (!near) this.#from = [x, z];
    if (!near) return;
    const runs = way > 0.05;
    const to = runs
      ? Math.atan2(x - this.#from[0], z - this.#from[1])
      : Math.atan2(her.x - x, her.z - z) * 0.8;
    const turn = runs || Math.abs(to) < 1 ? to : 0;
    const off = Math.atan2(Math.sin(turn - this.#turn), Math.cos(turn - this.#turn));
    this.#turn += off * (1 - Math.exp(-dt * (runs ? 9 : 3)));
    const k = runs ? Math.min(1, (dt * RUNS) / way) : 1;
    this.#from = [this.#from[0] + (x - this.#from[0]) * k, this.#from[1] + (z - this.#from[1]) * k];
    this.#shade.position.set(this.#from[0], 0.02, this.#from[1]);
    const at = { x: this.#from[0], y: 0, z: this.#from[1] };
    guest.move(dt, { ...at, facing: this.#turn, speed: runs ? RUNS : 0, turn: 0 }, { upright: up });
  }
  dispose() {
    this.#kit.dispose();
    this.#page.dispose();
    this.#says.dispose();
    for (const { name } of this.#spots) name.dispose();
    this.#guest?.dispose();
  }
}
