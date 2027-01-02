import type { Showing } from "@brainy/game-sdk";
import * as T from "three";
import type { Player } from "../../characters";
import type { Sound } from "../../street/sound";
import type { Task, Told } from "../lab/data";
import type { Learned, PlayGoal } from "../plays/play";
import type { PlaceScene } from "../scene";
import type { Walk } from "../walk";
import { Choose } from "./choose";
import { Lead } from "./lead";
import { Library, STORIES, TELLS } from "./library";
import { opened } from "./open";
import { choose, chosen, type Language } from "./pack";
import { Press } from "./press";
import { FRIEND } from "./shots";
import { Sounds } from "./sounds";
import { apart, Dusk, RADIUS, Words } from "./spots";
import type { Stage } from "./stage";
import { ASKS, Stall } from "./stall";
import { type People, Talk } from "./talk";
import type { Times } from "./times";
import { Voice } from "./voice";
import { Written } from "./written";

/** Seconds until the camera is where one sees all of a stage, and until it is back behind the player. */
const COMES = 1.1;
const GOES = 0.8;
/** Slower than this, in metres a second and for so long, one has stopped. */
const SLOW = 1.2;
const STOPS = 0.3;
/** From how near whoever asks at the stall is brought, in metres. */
const NEAR = 30;
/** The names of the stations of the tenses. */
const TIMES: Record<string, string> = {
  עכשיו: "now",
  "כל יום": "days",
  "שלושה זמנים": "thrice",
  הפעמון: "bell",
  כבר: "done",
};
/** From how near a place has its name over it, in metres. */
const CLOSE = 11;
/** And whoever tells the stories, with their voice. */
const SOON = 24;

const seen = new T.Vector3();
/** Where one chooses which language is learned here. */
const LANGUAGES: PlayGoal = {
  id: "language",
  name: "איזו שפה לומדים?",
  drawing: "M3 4h12v9H9.500l-3.500 3.500V13H3zM18 8h3v9h-2v3l-3-3h-5",
  at: [-0.3, 16.2],
  sight: [0, 2, 11],
};

/** Somebody who came: who it is, and whether a sentence says "he". */
export interface Came {
  who: Player;
  id: string;
  he: boolean;
}
export interface WordsOptions {
  /** The stations of the tenses, which are a file of their own. */
  Times: typeof Times;
  scene: PlaceScene;
  walk: Walk;
  /** The pictures of the words. */
  goods: T.Texture;
  /** The figures that the press prints. */
  people: T.Texture;
  /** A soft shadow for whoever stands at the stall. */
  shade: T.Mesh;
  signal: AbortSignal;
  onTask(task: Task | null): void;
  onSound(name: "tap" | "right" | "place" | "throw"): void;
  mixer(): Sound["mixer"];
  glad(): void;
  run(x: number, z: number): void;
  /** Somebody else of the world, ready to stand there: a character by its id, or each number another one. */
  guest(which: number | string): Promise<Came>;
  /** Who plays. */
  plays: People;
}

/**
 * What the street of words has and no other place: the line with a page for each language, the writing that comes once one
 * is chosen, and the stall where one learns its words. Its code comes only with that street.
 */
export class WordStreet implements Learned {
  readonly group = new T.Group();
  readonly #o: WordsOptions;
  readonly #written: Written;
  readonly #voice: Voice;
  readonly #choose: Choose;
  readonly #stall: Stall;
  readonly #sounds: Sounds;
  readonly #press: Press;
  readonly #library: Library;
  readonly #times: Times;
  readonly #dusk = new Dusk();
  readonly #lead = new Lead();
  readonly #talk: Talk;
  /** Whoever asks at the stall. */
  #asker: Pick<Came, "who" | "id"> | null = null;
  /** Who was asked to come and talk. */
  #friend = "";
  /** What is learned where, for whoever is on the way. */
  readonly #signs: readonly { name: string; words: Words; at: T.Vector3 }[];
  readonly #all: readonly Stage[];
  #language: Language | null = chosen();
  #now: Stage | null = null;
  #here = false;
  #look = 0;
  #said = "";
  #still = 0;
  readonly #met = new Set<string>();
  readonly #guests = new Map<number, Promise<Came>>();
  #gone = false;
  readonly #was = new T.Vector3(0, -99, 0);
  readonly #eye = new T.PerspectiveCamera();

  constructor(o: WordsOptions) {
    this.#o = o;
    const hands = {
      sound: o.onSound,
      say: (what: string, loud?: number) =>
        what ? void this.#voice.say(this.#language?.id ?? "", what, loud) : this.#voice.hush(),
      more: (shelf: string) => this.#voice.more(`${this.#language?.id}-${shelf}`),
      ready: (shelf: string) => void this.#voice.ready(`${this.#language?.id}-${shelf}`),
      glad: o.glad,
      run: o.run,
    };
    this.#voice = new Voice(o.mixer, o.signal);
    this.#written = new Written(o.scene.houses, o.scene.ground);
    this.#choose = new Choose(o.scene, hands, this.#language, (language, from) =>
      this.#opens(language, from),
    );
    this.#stall = new Stall(hands, o.shade, o.signal);
    this.#sounds = new Sounds(o.scene, hands, o.goods);
    this.#press = new Press(o.scene, hands, o.people, o.walk);
    this.#press.hold();
    this.#library = new Library(o.scene, hands, o.goods, o.shade.clone());
    this.#library.hold();
    this.#times = new o.Times({
      scene: o.scene,
      hands,
      signal: o.signal,
      people: o.plays,
      bring: () =>
        Promise.all(
          // Whoever tells the stories is one of them.
          [2, 3, 1].map(async (which) => {
            const guest = await this.#guest(which);
            this.group.add(guest.who.group);
            return { ...guest, shade: o.shade.clone() };
          }),
        ),
    });
    o.walk.posts.push(...this.#times.friends.posts);
    this.#talk = new Talk(hands, o.plays, o.shade.clone(), o.signal);
    this.#all = [
      this.#choose,
      this.#sounds,
      this.#stall,
      this.#press,
      ...this.#times.all,
      this.#library,
      this.#talk,
    ];
    this.#signs = (
      [
        ["מילים", 4.5, 3.75, 0.9],
        ["צלילים", 0, 0.75, 14.6],
        ["משפטים", -2.85, 4.5, -1.6],
        ["סיפורים", 0, 3.6, -27.4],
        ["עכשיו", 0.6, 2.9, -12.1],
        ["כל יום", -6.3, 1.9, 12],
        ["שלושה זמנים", -4.9, 2.4, 2.8],
        ["הפעמון", 5, 2.9, -13.6],
        ["כבר", -5.5, 2.7, -24.6],
        ["שיחה", ...Talk.sign],
      ] as const
    ).flatMap(([name, ...at]) => {
      if (TIMES[name] && !opened(TIMES[name])) return [];
      const words = new Words(18);
      words.write(name, "rtl");
      return [{ name, words, at: new T.Vector3(...at) }];
    });
    this.group.add(
      this.#choose.line.group,
      ...this.#all.map((s) => s.ground),
      ...this.#signs.map((s) => s.words.mesh),
      this.#times.friends.group,
      this.#dusk.mesh,
      this.#lead.group,
    );
    if (!this.#language) return;
    this.#learns(this.#language);
    this.#voice.more(this.#language.id);
  }
  /** The writing of a language that was chosen before is there from the first picture on. */
  async ready() {
    const pack = this.#language?.pack;
    if (pack) await this.#written.write(pack);
  }
  #learns(language: Language) {
    this.#stall.speaks(language);
    this.#sounds.speaks(language);
    this.#press.speaks(language);
    this.#times.speaks(language);
    this.#library.speaks(language);
    this.#talk.speaks(language);
  }
  #opens(language: Language, from: [number, number]) {
    if (!language.pack) return;
    this.#voice.more(language.id);
    this.#language = language;
    choose(language);
    this.#learns(language);
    void this.#written.write(language.pack, from);
    setTimeout(() => this.#gone || void this.#voice.say(language.id, "hello"), 450);
  }
  /** Somebody is where one does something, so a finger on the picture doesn't look around. */
  get on() {
    return this.#here && this.#look > 0.3;
  }
  /** One place at a time: what comes next, to where the arrows on the ground run as well. Before that, the line of the languages. */
  get goals(): readonly PlayGoal[] {
    if (!this.#language) return [LANGUAGES];
    const { next } = this.#lead;
    return next ? [{ ...next, sight: [next.at[0], 0.3, next.at[1]] }] : [];
  }
  /** Its circle calls all the time, until one is there. */
  calls() {}
  /** From which side the camera looks there. */
  get side() {
    return 0;
  }
  facing(x: number, z: number): number | null {
    return this.#here ? (this.#now?.facing(x, z) ?? null) : null;
  }
  act() {
    if (this.#here) this.#now?.act();
  }
  hint() {
    if (this.#here) this.#now?.hint();
  }
  example(way: Showing) {
    if (this.#here) this.#now?.example?.(way);
  }
  easier() {
    if (this.#here) this.#now?.easier?.();
  }
  get asks() {
    return this.#here;
  }
  /** What a finger touched, from 0 to 1 from the left and from the top: a circle to run to, or a page that is still closed. */
  tap(
    x: number,
    y: number,
    cam: T.PerspectiveCamera,
  ): { to?: readonly [number, number]; told?: Told } | null {
    const ray = new T.Raycaster();
    ray.setFromCamera(new T.Vector2(x * 2 - 1, 1 - y * 2), cam);
    const floor = ray.ray.intersectPlane(new T.Plane(new T.Vector3(0, 1, 0), 0), new T.Vector3());
    const near = (c: { x: number; z: number }) => (floor ? Math.hypot(floor.x - c.x, floor.z - c.z) : 99);
    const [c] = this.#all.flatMap((s) => s.circles()).sort((a, b) => near(a) - near(b));
    if (c && near(c) < RADIUS * 1.25) return { to: [c.x, c.z] };
    const page = this.#choose.line.tap(ray);
    if (!page || page.pack) return null;
    if (this.#here && this.#now === this.#choose) {
      this.#choose.tells(page);
      return {};
    }
    return {
      told: { key: page.id, name: page.name, text: "השפה הזאת עוד לא נפתחה. בינתיים לומדים אנגלית." },
    };
  }
  step(
    dt: number,
    her: T.Vector3,
    cam: T.PerspectiveCamera,
    page: readonly [w: number, h: number],
    calm: boolean,
  ) {
    const up = cam.aspect < 1;
    if (dt > 0) {
      this.#still = her.distanceTo(this.#was) / dt < SLOW ? this.#still + dt : 0;
      this.#was.copy(her);
    }
    if (Math.hypot(her.x - ASKS[0], her.z - ASKS[1]) < NEAR) void this.#bring("asks", 0, ASKS, this.#stall);
    if (this.#language && Math.hypot(her.x - STORIES[0], her.z - STORIES[1]) < SOON) {
      this.#voice.more(`${this.#language.id}-stories`);
      void this.#bring("tells", 1, TELLS, this.#library);
    }
    if (Math.hypot(her.x - FRIEND[0], her.z - FRIEND[1]) < NEAR) void this.#meets();
    // Whoever is at one stays there until they leave it, also where two of them are close to each other.
    const still = this.#still > STOPS;
    const mine = this.#here && this.#now?.holds(her.x, her.z, true, still) ? this.#now : null;
    const next = mine ?? this.#all.find((s) => s.holds(her.x, her.z, false, still));
    if (next && (next !== this.#now || !this.#here)) {
      // Another stage waits until the one before has let go of the picture.
      if (next === this.#now || this.#look === 0) {
        if (this.#here) this.#now?.leave();
        this.#now = next;
        this.#here = true;
        next.begin();
      } else this.#leave();
    } else if (!next) this.#leave();
    this.#look = Math.min(1, Math.max(0, this.#look + (this.#here ? dt / COMES : -dt / GOES)));
    if (calm) this.#look = this.#here ? 1 : 0;
    const look = this.#now ? T.MathUtils.smootherstep(this.#look, 0, 1) * this.#now.share(her.x, her.z) : 0;
    if (this.#now && look > 0) {
      const { at, to, fov } = this.#now.view(up);
      const eye = this.#eye;
      eye.position.set(...at);
      eye.lookAt(...to);
      cam.position.lerp(eye.position, look);
      cam.quaternion.slerp(eye.quaternion, look);
      // A very narrow picture still holds all of it.
      const wider = Math.max(1, (up ? 0.45 : 1.6) / cam.aspect);
      const whole = T.MathUtils.radToDeg(Math.atan(Math.tan(T.MathUtils.degToRad(fov / 2)) * wider)) * 2;
      cam.fov += (whole - cam.fov) * look;
      cam.updateProjectionMatrix();
      cam.updateMatrixWorld(true);
    }
    if (this.#language) {
      const at = this.#here ? this.#now : null;
      this.#library.lent = this.#times.step(dt, her, { at, cam, page, calm });
    }
    for (const s of this.#all) {
      const mine = s === this.#now;
      s.step({
        dt,
        her,
        cam,
        page,
        up,
        calm,
        here: mine && this.#here,
        look: mine ? look : 0,
        free: !this.#here,
      });
    }
    // It may be the same one who waits for a talk, and nobody is at two places in one picture.
    if (this.#asker) {
      const talks = seen.set(FRIEND[0], 1, FRIEND[1]).project(cam);
      const twice = this.#asker.id === this.#friend && Math.abs(talks.x) < 1.25 && talks.z < 1;
      this.#asker.who.group.visible = !twice || this.#now === this.#stall;
    }
    const open = !!this.#language && !this.#here && this.#look === 0;
    this.#lead.step(
      { dt, her, cam, page, up, calm, here: false, look: 0, free: open },
      this.#language?.pack && this.#language.id,
    );
    // Only what is close has its name, so that nothing is louder than where one goes next.
    const lead = { name: "", words: this.#lead.words, at: this.#lead.at };
    const close = this.#signs.filter(
      (s) => s.name !== this.#lead.name && Math.hypot(s.at.x - her.x, s.at.z - her.z) < CLOSE,
    );
    const names = (this.#lead.words.shown ? [lead, ...close] : close).flatMap(({ words, at }) => {
      // And only what is well inside the picture, so that none comes under the buttons.
      const far = words === lead.words ? -99 : at.distanceTo(cam.position);
      const { x, y, z } = seen.copy(at).project(cam);
      if (!open || z >= 1) return [];
      // Where one goes next is written there in any case, so the others make room for it.
      if (words !== lead.words && (Math.abs(x) >= 0.86 || Math.abs(y) >= (up ? 0.72 : 0.6))) return [];
      const { half, shown } = words;
      // It always stays whole on the page.
      const most = Math.max(0, page[0] / 2 - half[0] - 10);
      const on = T.MathUtils.clamp((x * page[0]) / 2, -most, most);
      return { words, x: on, y: (y * page[1]) / 2, half, far, shown };
    });
    const kept = new Set([...apart(names)].map((n) => n.words));
    for (const { words, at } of this.#signs) {
      words.shown = kept.has(words);
      words.step(dt, at, cam, page, calm);
    }
    const now = this.#here ? this.#now : null;
    this.#written.quiet = now === this.#sounds;
    // Before a sentence there are no other words, and the days don't lie among other stones.
    this.#written.hushed = this.#times.has(now) || now === this.#talk;
    this.#written.bare = this.#times.bare(now);
    this.#dusk.step(this.#times.has(this.#now) ? look : 0);
    this.#written.step(calm ? 99 : dt);
    this.#tell();
  }
  #leave() {
    if (!this.#here) return;
    this.#here = false;
    this.#now?.leave();
  }
  #guest(which: number) {
    const guest = this.#guests.get(which) ?? this.#o.guest(which);
    this.#guests.set(which, guest);
    guest.catch(() => this.#guests.delete(which));
    return guest;
  }
  async #bring(
    who: string,
    which: number,
    at: readonly [number, number],
    to: { welcome(guest: Player): void },
  ) {
    if (this.#met.has(who)) return;
    this.#met.add(who);
    try {
      const { who: guest, id } = await this.#guest(which);
      if (this.#gone) return guest.dispose();
      to.welcome(guest);
      if (who === "asks") this.#asker = { who: guest, id };
      // Nobody walks through somebody.
      this.#o.walk.posts.push([...at, 0.28]);
      this.group.add(guest.group);
    } catch {
      // It goes on alone.
    }
  }
  /** A friend to talk to. When whoever plays becomes that friend, another one comes. */
  async #meets() {
    const who = this.#talk.wants;
    if (!who || who === this.#friend) return;
    const before = this.#friend;
    this.#friend = who;
    try {
      const { who: guest } = await this.#o.guest(who);
      if (this.#gone || this.#friend !== who) return guest.dispose();
      this.#talk.welcome(guest, who);
      if (!before) this.#o.walk.posts.push([...FRIEND, 0.28]);
      this.group.add(guest.group);
    } catch {
      // Without a friend there is no talk, and the rest of the street goes on.
    }
  }
  /** The page hears only what is new. */
  #tell() {
    const task = this.#here ? (this.#now?.says() ?? null) : null;
    const key = JSON.stringify(task);
    if (key === this.#said) return;
    this.#said = key;
    this.#o.onTask(task);
  }
  dispose() {
    this.#gone = true;
    for (const s of this.#all) s.dispose();
    this.#times.dispose();
    this.#lead.dispose();
    for (const { words } of this.#signs) words.dispose();
    this.#written.dispose();
    this.#dusk.dispose();
    this.#voice.dispose();
  }
}
