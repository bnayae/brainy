import { Example, type Showing, show } from "@brainy/game-sdk";
import * as T from "three";
import { characterById, type Player } from "../../characters";
import type { Doer, Doing } from "../../characters/strike";
import { bytes, kindOf } from "../../street/load";
import type { Task } from "../lab/data";
import { Act } from "./act";
import { Goods, own, Solid } from "./goods";
import { type Shelf as Models, Shelves } from "./models";
import type { Language } from "./pack";
import { HINTS, Known, STEPS } from "./rounds";
import { Said } from "./said";
import { FRIEND, GIVES, HAT, HOME, lineOut, onGround, type Place, places, shotOf, TALL, TURN } from "./shots";
import { Choice, Words } from "./spots";
import type { Hands, Now, Shot, Stage } from "./stage";
import clips from "./talk.json" with { type: "json" };
import { askedLike, buildsOf, Chat, type Line, type Mood, type Reply, type Sight, talking } from "./talks";

/** Each character as a picture, in the moods of `CELLS`. Made by `model/moods.mjs`. */
export const pictures: Record<string, string> = {
  decoder: new URL("../../../assets/words/talk-decoder.avif", import.meta.url).href,
  surfer: new URL("../../../assets/words/talk-surfer.avif", import.meta.url).href,
  builder: new URL("../../../assets/words/talk-builder.avif", import.meta.url).href,
  android: new URL("../../../assets/words/talk-android.avif", import.meta.url).href,
  runner: new URL("../../../assets/words/talk-runner.avif", import.meta.url).href,
};
const CELLS = ["happy", "tired", "hungry", "no", "name"] as const;
const cell = (mood: (typeof CELLS)[number]) =>
  [CELLS.indexOf(mood) / CELLS.length, 0, 1 / CELLS.length, 1] as const;
/** Who stands there. Whoever plays isn't met, so there are two. */
export const friendOf = (me: string) => (me === "android" ? "builder" : "android");

/** How small the circles are, next to the others in the street: three of them lie close to him. */
const SMALL = 0.69;
/** From how near somebody stands in one of them, and how long they have stopped there before it speaks. */
const IN = 0.5;
const RESTS = 0.06;
/** He opens the talk after his face was seen, and begins each turn after a breath. */
const OPENS = 1.5;
const BREATH = 0.45;
/** Since what one says is chosen until it is heard. */
const SAYS = 0.55;
/** For how long they wave at the end. */
const WAVES = 2.6;
/** What goes from hand to hand does it between these, in seconds. */
const HANDS = [1.05, 1.35] as const;
/** From how near the talk is brought, and from how far its models are let go of. */
const SOON = 15;
const FAR = 30;
/** How long a mouth moves: `talk.json` has so many numbers a second. */
const MOUTH = 20;
/** Of the page, in dots: the top that is the task's, upright and wide, and the letters of a line. */
const TOP = [150, 88] as const;
const LETTERS = [19, 32] as const;
/** From left to right, where the words of a sentence go in its line. */
const ROWS = { up: [-1.2, -0.45, 0.42], wide: [-1.6, -0.8, 0.15] } as const;

const voiceOf = (me: string) => characterById(me).voice;
const spoken = clips as unknown as Record<string, Record<string, [number, number]> | undefined>;
const mouths = (clips as unknown as { mouth: Record<string, string> }).mouth;
/** How long a clip is, in seconds. */
const long = (clip: string) => {
  for (const part of ["en-talk", "en-talk-her", "en-talk-him"]) {
    const at = spoken[part]?.[clip];
    if (at) return at[1] - at[0];
  }
  return 1.8;
};

/** Who is in the talk beside the friend, as the town has them. */
export interface People {
  /** Who plays: an id from characters/list.ts. */
  me(): string;
  player(): Player | null;
  /** What the player does with the whole body for now, whoever plays. Null: nothing but its own moves. */
  over(make: ((o: Doer) => Doing) | null): void;
}
interface Spot {
  choice: Choice;
  figure: Goods;
  thing: Solid;
  word: Words;
  /** What stands over it. */
  over: "figure" | "thing" | "word";
  /** What is there now: an answer, or a word of the sentence. */
  reply: Reply | null;
  piece: { word: string; id: string } | null;
  at: Place;
}
/** A word that was found, on its way from its circle to the line. */
interface Piece {
  words: Words;
  from: Place;
  /** From below 0, where it waits until its circle is gone, to 1, in the line. */
  t: number;
}

/** The long shadow of somebody on the ground. In the rest of the street the soft one is enough. */
const shadow = (who: Player | null, on: boolean) =>
  who?.group.traverse((o) => {
    if (o instanceof T.Mesh && o.material instanceof T.ShaderMaterial && o.material.stencilWrite)
      o.visible = on;
  });
/** The stall of words: there one goes on. */
const STALL = [4.35, 3.7] as const;
const place = new T.Vector3();
const seen = new T.Frustum();
const eye = new T.Matrix4();
/** All of him, with his arms out and his long shadow. */
const body = new T.Sphere(new T.Vector3(), 3.2);

/**
 * The talk: a friend stands beside the tree, and one answers, asks and says goodbye by walking to an answer and then
 * telling it to him. What is said is in `talks.ts`, and `Chat` knows how it goes. Here is how it looks and sounds.
 */
export class Talk implements Stage {
  readonly ground = new T.Group();
  readonly #hands: Hands;
  readonly #people: People;
  readonly #signal: AbortSignal;
  readonly #spots: readonly Spot[];
  readonly #his = new Said(25);
  readonly #mine = new Said(25);
  /** The same for an answer in the circle closest to the picture, where it lies on the ground. */
  readonly #low = new Words(24);
  readonly #pieces: readonly Piece[];
  readonly #gift = new Solid([0, 0]);
  readonly #hat = new Solid([HAT[0], HAT[2]]);
  #given: T.BufferGeometry | null = null;
  readonly #shade: T.Mesh;
  readonly #shelves: Shelves;
  /** The pictures of who plays and of the friend. */
  readonly #drawn = new Map<string, T.Texture | null>();
  #first: Models | null = null;
  #models: Models | null = null;
  #language: Language | null = null;
  #chat: Chat | null = null;
  #friend = "";
  #guest: Player | null = null;
  #act: Act | null = null;
  #child: Act | null = null;
  /** Whose long shadow is there now. */
  #lit: Player | null = null;
  #near = false;
  #here = false;
  #up = true;
  /** Seconds since this part began, and whether what belongs to it was said. */
  #t = 0;
  #said = false;
  #at = -1;
  #was = -1;
  #rest = 0;
  /** One moved since there is something to choose, so nobody begins inside an answer. */
  #moved = false;
  /** The circles of this turn are there. */
  #offered = false;
  #hints = 0;
  /** Another sentence that one looks at step by step, while one's own waits. */
  readonly #example = new Example<{ reply: Reply; step: number }>();
  #looked = 0;
  #speaks: { clip: string; t: number; who: "his" | "mine" } | null = null;
  #cam: Shot | null = null;
  #turn = TURN;
  readonly #her = new T.Vector3(...[onGround(HOME)[0], 0, onGround(HOME)[1]]);
  readonly #from = new T.Vector3();
  #gone = false;

  constructor(hands: Hands, people: People, shade: T.Mesh, signal: AbortSignal) {
    this.#hands = hands;
    this.#people = people;
    this.#signal = signal;
    this.#shelves = new Shelves(signal);
    this.#shade = shade;
    shade.position.set(FRIEND[0], 0.02, FRIEND[1]);
    shade.visible = false;
    this.#spots = places(true, false).map((at) => {
      const [x, z] = onGround(at);
      const choice = new Choice(x, z, TURN);
      choice.mesh.scale.setScalar(SMALL);
      choice.bare = true;
      const figure = new Goods(null, [x, z]);
      figure.size = 1.36;
      figure.high = 0.64;
      figure.still = true;
      const thing = new Solid([x, z]);
      thing.size = 0.74;
      thing.high = 0.56;
      return { choice, figure, thing, word: new Words(27), over: "word", reply: null, piece: null, at };
    });
    this.#pieces = this.#spots.map(() => ({ words: new Words(27), from: HOME, t: -1 }));
    this.#gift.size = 0.34;
    this.#gift.dim = 0;
    this.#hat.size = 0.95;
    this.#hat.high = HAT[1];
    this.#hat.dim = 0;
    this.ground.add(
      ...this.#spots.flatMap((s) => [s.choice.mesh, s.figure.mesh, s.thing.mesh, s.word.mesh]),
      ...[...this.#his.lines, ...this.#mine.lines, this.#low].map((l) => l.mesh),
      ...this.#pieces.map((p) => p.words.mesh),
      this.#gift.mesh,
      this.#hat.mesh,
      shade,
    );
  }
  /** Where its sign is. */
  static readonly sign = [FRIEND[0], 2.5, FRIEND[1]] as const;
  /** Who should stand there, or nobody while there is nothing to say in this language. */
  get wants() {
    return this.#open ? friendOf(this.#people.me()) : "";
  }
  get #open() {
    return !!this.#language && !!spoken[`${this.#language.id}-talk`];
  }
  /** Who stands there came, and who was there before goes. */
  welcome(guest: Player, who: string) {
    this.#guest?.group.removeFromParent();
    this.#guest?.dispose();
    this.#guest = guest;
    this.#friend = who;
    guest.over((o) => {
      this.#act = new Act(o);
      return this.#act;
    });
    shadow(guest, this.#here);
  }
  speaks(language: Language) {
    this.#language = language;
    this.#chat = null;
  }
  /** How many talks were finished, so that each begins in another way. It stays on the device. */
  get #count() {
    try {
      return Number(localStorage.getItem(`brainy.talks.${this.#language?.id}`)) || 0;
    } catch {
      return 0;
    }
  }
  #counts() {
    try {
      localStorage.setItem(`brainy.talks.${this.#language?.id}`, String(this.#count + 1));
    } catch {
      // Without a place to keep it, each talk is the first one.
    }
  }
  #opens() {
    if (!this.#language) return;
    const chat = new Chat(talking(this.#count, new Known(this.#language.id)));
    this.#chat = chat;
    this.#models = null;
    void this.#shelves.bring(chat.talking.shelf).then((models) => {
      if (this.#chat !== chat || this.#gone) return;
      this.#models = models;
      this.#fills();
    });
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    if (!this.#open || !this.#guest || this.#friend !== this.wants) return false;
    const more = was ? 0.9 : 0;
    const out = FRIEND[0] - x;
    return out < 3.6 + more && out > -more && Math.abs(z - FRIEND[1]) < 2.6 + more && (was || still);
  }
  /** He has finished, and one chooses. */
  get #chooses() {
    const chat = this.#chat;
    return (
      !!chat &&
      !this.#example.on &&
      chat.phase === "ask" &&
      this.#said &&
      this.#t > this.#listens(chat.turn.his)
    );
  }
  /** They have said goodbye, and there may be another talk. */
  get #rests() {
    return this.#chat?.phase === "done" && this.#t > WAVES;
  }
  #listens(line: Line) {
    return Math.max(1.5, long(`his-${line.id}`) + 0.25);
  }
  get #gives() {
    const chat = this.#chat;
    return chat?.phase === "then" && !!chat.reply?.gives;
  }
  get #points() {
    const chat = this.#chat;
    return chat?.phase === "then" && chat.reply?.do?.[1] === "point";
  }
  #shot(up: boolean): Shot {
    const chat = this.#chat;
    return shotOf(up, {
      her: this.#her,
      chooses: this.#chooses || this.#rests,
      face: chat?.turn.id === "hello" && chat.phase === "ask" && !this.#said,
      gives: this.#gives || (chat?.phase === "mine" && chat.builds && this.#t > -0.2),
      hat: this.#points,
    });
  }
  view(up: boolean): Shot {
    return this.#cam ?? this.#shot(up);
  }
  share() {
    return 1;
  }
  /** To him, once one stands: on the way it would turn the last step to him, and out of a circle. */
  facing(x: number, z: number) {
    if (this.#rest <= RESTS) return null;
    return Math.atan2(FRIEND[0] - x, FRIEND[1] - z);
  }
  begin() {
    this.#here = true;
    this.#cam = null;
    this.#voices();
    this.#hands.ready("talk");
    this.#hands.ready(`talk-${voiceOf(this.#people.me())}`);
    this.#people.over((o) => {
      this.#child = new Act(o);
      return this.#child;
    });
    shadow(this.#guest, true);
    if (!this.#chat || this.#chat.phase === "done") this.#opens();
    // Whoever went away in the middle goes on from the same place.
    else this.#chat.back();
    this.#lay();
  }
  leave() {
    this.#example.close();
    this.#here = false;
    this.#says("", "his");
    this.#people.over(null);
    this.#child = null;
    this.#act?.does([]);
    shadow(this.#guest, false);
    shadow(this.#lit, false);
    this.#lit = null;
  }
  #voices() {
    this.#hands.more("talk");
    this.#hands.more(`talk-${voiceOf(this.#people.me())}`);
  }
  #runs(to: Place) {
    this.#hands.run(...onGround(to));
  }
  /** What one may do in this turn is laid out on the ground. */
  #lay() {
    const chat = this.#chat;
    if (!chat) return;
    this.#t = 0;
    this.#said = false;
    this.#moved = this.#offered = false;
    this.#hints = 0;
    this.#rest = 0;
    this.#was = -1;
    for (const p of this.#pieces) p.t = -1;
    if (this.#here) this.#runs(HOME);
    // What was offered was given, and its painting makes room for the things that one asks about.
    if (chat.turn.id === "ask" && chat.talking.shelf !== "first" && this.#models) {
      this.#models = this.#given = null;
      this.#shelves.drop(chat.talking.shelf);
    }
    const { replies } = chat;
    const on = replies.length === 2 ? [0, 2] : [0, 1, 2];
    this.#spots.forEach((s, i) => {
      s.reply = (on.includes(i) && replies[on.indexOf(i)]) || null;
      s.piece = (chat.builds && chat.words[i]) || null;
      s.over = "word";
      s.word.write(s.piece?.word ?? this.#shows(s, s.reply?.sight));
    });
    this.#stand();
  }
  /** What stood there as a word until its picture came gets it now, and nothing begins again. */
  #fills() {
    for (const s of this.#spots)
      if (s.reply && s.over === "word") s.word.write(this.#shows(s, s.reply.sight));
  }
  /** Puts over a circle what the answer looks like. Answers with the word for it, when there is no picture. */
  #shows(s: Spot, sight: Sight | undefined): string {
    if (!sight) return "";
    if ("word" in sight) return sight.word;
    if ("thing" in sight) {
      const from = [this.#first, this.#models].find((m) => m?.shapes.has(sight.thing));
      const shape = from?.shapes.get(sight.thing);
      if (!from || !shape) return sight.thing;
      s.thing.lay(shape, from.painting);
      s.over = "thing";
      return "";
    }
    const map = this.#drawn.get("me" in sight ? this.#people.me() : this.#friend);
    if (!map) return "me" in sight ? sight.me : "name";
    s.figure.lay(cell("me" in sight ? sight.me : "name"), map);
    s.over = "figure";
    return "";
  }
  /** Where the circles are depends on how the picture is held, and that may change at any moment. */
  #stand() {
    const all = places(this.#up, !!this.#chat?.builds);
    this.#spots.forEach((s, i) => {
      s.at = all[i] as Place;
      const [x, z] = onGround(s.at);
      s.choice.put(x, z);
      s.figure.stand(x, z);
      s.thing.stand(x, z);
    });
  }
  /** Brings a picture of somebody, once. */
  #draws(who: string) {
    const url = pictures[who];
    if (!url || this.#drawn.has(who)) return;
    this.#drawn.set(who, null);
    void bytes(url, undefined, this.#signal)
      .then((b) =>
        createImageBitmap(new Blob([b as ArrayBuffer], { type: kindOf(url) }), { imageOrientation: "flipY" }),
      )
      .then((image) => {
        if (this.#gone) return image.close();
        const map = new T.Texture(image);
        map.flipY = false;
        map.colorSpace = T.NoColorSpace;
        map.anisotropy = 4;
        map.needsUpdate = true;
        this.#drawn.set(who, map);
        this.#fills();
      })
      // There are the words, and it may come the next time.
      .catch(() => this.#drawn.delete(who));
  }
  #says(clip: string, who: "his" | "mine") {
    this.#speaks = clip ? { clip, t: 0, who } : null;
    this.#hands.say(clip);
  }
  /** He says it. */
  #tells(line: Line) {
    this.#says(`his-${line.id}`, "his");
  }
  /** Whoever plays says it, in their own voice. */
  #speaksUp(id: string) {
    this.#says(`${voiceOf(this.#people.me())}-${id}`, "mine");
  }
  says(): Task {
    const chat = this.#chat;
    if (!chat) return { name: "עוד רגע", text: "החבר כבר כאן.", act: "hear", ready: false };
    const { turn, reply, phase } = chat;
    const asks = {
      id: `${chat.builds ? "again" : turn.id}-${this.#count}`,
      missed: chat.missed > 0,
      hints: this.#hints,
      more: this.#hints < (chat.builds || turn.his.parts ? HINTS : 1),
      example: chat.builds,
    };
    const { now, page } = this.#example;
    if (now) {
      const { mine, words = [] } = now.reply;
      const [a, b] = words.map((w) => w.word);
      const all = [
        { name: `רוצים לומר: ${this.#means(mine)}`, text: "מה באנגלית בא קודם?" },
        { name: own(`${a} ${b}`), text: "המילה הקטנה באה לפני הדבר." },
        { name: own(mine.says), text: `ובסוף ${own("please")}: בבקשה.` },
      ] as const;
      return { ...all[now.step as 0 | 1 | 2], act: "next", ready: true, heard: mine.says, example: page };
    }
    if (phase === "done")
      return this.#more
        ? { name: "עוד שיחה", text: "הפעם במילים אחרות.", act: "pick", ready: true }
        : {
            name: "שיחה שלמה באנגלית!",
            text: "בעיגול יש עוד שיחה, ומכאן רצים אל דוכן המילים.",
            act: "go",
            of: "דוכן המילים",
            ready: true,
          };
    if (phase === "mine")
      return {
        name: chat.builds ? "המשפט שלם!" : "ככה אומרים",
        text: `בעברית: ${this.#means(reply?.mine)}`,
        act: "next",
        ready: false,
        heard: reply?.mine.says,
        asks,
      };
    if (phase === "then")
      return {
        name: "החבר עונה",
        text: `בעברית: ${reply?.his.means}`,
        act: "next",
        ready: this.#t > long(`his-${reply?.his.id}`) + 0.2,
        heard: reply?.his.says,
        asks,
      };
    if (!this.#chooses)
      return { name: "מקשיבים", text: "החבר מדבר.", act: "hear", ready: true, heard: turn.his.says, asks };
    const in_ = this.#spots[this.#at]?.reply;
    if (in_)
      return {
        name: turn.name,
        text: this.#hints
          ? `${own(in_.mine.says)} בעברית: ${this.#means(in_.mine)}`
          : "לוחצים ✓ ואומרים את זה לחבר.",
        act: "pick",
        ready: true,
        heard: in_.mine.says,
        asks,
      };
    return { name: turn.name, text: this.#helps(), act: "hear", ready: true, heard: turn.his.says, asks };
  }
  /** What whoever plays says, in Hebrew: as a boy or as a girl. */
  #means(line?: Line) {
    return (voiceOf(this.#people.me()) === "her" && line?.her) || line?.means;
  }
  /** What the help says: first all of it in Hebrew, then piece by piece. */
  #helps() {
    const chat = this.#chat as Chat;
    const { his } = chat.turn;
    if (chat.builds && this.#hints)
      return this.#hints > 1 ? buildsOf(chat.reply as Reply) : `רוצים לומר: ${this.#means(chat.reply?.mine)}`;
    if (this.#hints > 1 && his.parts) return `${his.parts.map(([a, b]) => `${own(a)}: ${b}`).join(", ")}.`;
    return this.#hints ? `החבר אמר: ${his.means}` : chat.turn.text;
  }
  hint() {
    if (!this.#chooses || this.#hints >= HINTS) return;
    this.#hints++;
  }
  /** How one builds another sentence, step by step. */
  example(way: Showing) {
    const chat = this.#chat;
    const was = this.#example.on;
    if (!chat?.reply || (!was && (way !== "open" || !chat.builds || !this.#chooses))) return;
    const own = chat.reply;
    show(this.#example, way, () => {
      const reply = askedLike(own, this.#looked++);
      return reply ? STEPS.map((step) => ({ reply, step })) : [];
    });
    const { now } = this.#example;
    if (!now && !was) return;
    // Nobody is in a word only because it is there again.
    this.#moved = false;
    this.#hands.sound(now?.step === 2 ? "right" : "tap");
    if (now?.step === 2) this.#speaksUp(now.reply.mine.id);
  }
  /** Somebody stands in the circle for another talk. */
  get #more() {
    return this.#chat?.phase === "done" && this.#at === 1;
  }
  act() {
    const chat = this.#chat;
    if (!chat) return;
    if (this.#example.on) return this.example("on");
    if (chat.phase === "done") {
      if (!this.#more) return this.#hands.run(...STALL);
      this.#hands.sound("tap");
      this.#opens();
      return this.#lay();
    }
    if (chat.phase === "then") return this.says().ready ? this.#next() : undefined;
    if (chat.phase === "mine") return;
    const reply = this.#chooses ? this.#spots[this.#at]?.reply : null;
    // The ear: he says it again.
    if (!reply) return this.#said ? this.#tells(chat.turn.his) : undefined;
    this.#hands.sound("tap");
    chat.pick(reply);
    this.#t = 0;
    this.#said = false;
  }
  #next() {
    const chat = this.#chat;
    if (!chat) return;
    chat.next();
    if (chat.phase !== "done") return this.#lay();
    this.#counts();
    this.#t = 0;
    this.#said = false;
    this.#moved = false;
    for (const s of this.#spots) {
      s.reply = s.piece = null;
      s.over = "word";
    }
    this.#spots[1]?.word.write("עוד שיחה", "rtl");
    this.#stand();
    this.#runs(HOME);
    this.#hands.sound("right");
  }
  circles() {
    return this.#here ? this.#spots.map((s) => s.choice).filter((c) => c.shown) : [];
  }
  step(now: Now) {
    const { dt, her, up, calm, here, cam } = now;
    const far = Math.hypot(her.x - FRIEND[0], her.z - FRIEND[1]);
    this.#comes(far);
    this.#t += dt;
    const still = her.distanceTo(this.#her) < 0.5 * dt;
    this.#rest = still ? this.#rest + dt : 0;
    this.#her.copy(her);
    if (up !== this.#up) {
      this.#up = up;
      this.#cam = null;
      this.#stand();
    }
    if (here) {
      const me = this.#people.player();
      if (me && me !== this.#lit) {
        this.#lit = me;
        shadow(me, true);
      }
      this.#goes(calm);
    }
    this.#films(dt, up, calm);
    this.#circles(now, far);
    this.#acts(dt, calm);
    this.#passes(dt, here, calm);
    this.#writes(now);
    this.#stands(dt, up, far, cam);
  }
  /** What it needs is brought when one comes near, and its models are let go of far away. */
  #comes(far: number) {
    if (!this.#open) return;
    if (far < SOON && !this.#near) {
      this.#near = true;
      this.#voices();
      void this.#shelves.bring("first").then((models) => {
        if (this.#gone || !this.#near) return;
        this.#first = models;
        this.#fills();
        const hat = models?.shapes.get("hat");
        if (models && hat) this.#hat.lay(hat, models.painting);
      });
      if (!this.#chat) this.#opens();
    }
    if (this.#near) {
      this.#draws(this.#people.me());
      if (this.#friend) this.#draws(this.#friend);
    }
    if (far > FAR && this.#near) {
      this.#near = false;
      this.#first = this.#models = this.#given = null;
      for (const thing of [this.#gift, this.#hat, ...this.#spots.map((s) => s.thing)])
        thing.mesh.visible = false;
      this.#shelves.rest();
      for (const map of this.#drawn.values()) this.#frees(map);
      this.#drawn.clear();
      if (this.#chat?.phase !== "done") this.#chat = null;
    }
  }
  /** The talk goes on by itself from one who spoke to the other. */
  #goes(calm: boolean) {
    const chat = this.#chat;
    if (!chat) return;
    const { phase, reply, turn } = chat;
    if (phase === "ask") {
      const begins = turn.id === "hello" && !calm ? OPENS : BREATH;
      if (!this.#said && this.#t > begins) {
        this.#said = true;
        this.#t = 0;
        this.#tells(turn.his);
      }
      if (this.#chooses && !this.#offered) {
        this.#offered = true;
        // Whoever stands where an answer comes up makes room for it, or nothing would happen there.
        const on = ({ at }: Spot) => {
          const [x, z] = onGround(at);
          return Math.hypot(this.#her.x - x, this.#her.z - z) < IN * 1.5;
        };
        if (this.#spots.some((s) => (s.reply ?? s.piece) && on(s))) this.#runs(HOME);
      }
      if (!this.#chooses) this.#from.copy(this.#her);
      else if (this.#her.distanceTo(this.#from) > 0.25) this.#moved = true;
    } else if (phase === "mine" && reply) {
      if (!this.#said && this.#t > SAYS) {
        this.#said = true;
        this.#speaksUp(reply.mine.id);
      }
      if (this.#t > SAYS + long(`${voiceOf(this.#people.me())}-${reply.mine.id}`) + 0.25) {
        chat.said();
        if (chat.phase !== "then") return this.#lay();
        this.#t = 0;
        this.#from.copy(this.#her);
        this.#tells(reply.his);
      }
    } else if (phase === "then") {
      // Who walks on has heard enough.
      if (this.says().ready && !this.#gives && this.#her.distanceTo(this.#from) > 0.6) this.#next();
    } else if (this.#her.distanceTo(this.#from) > 0.25) this.#moved = true;
  }
  /** It comes softly from one shot to the next. */
  #films(dt: number, up: boolean, calm: boolean) {
    const goal = this.#shot(up);
    if (!this.#cam || calm) {
      this.#cam = goal;
      return;
    }
    const k = 1 - Math.exp(-dt * 4.2);
    const { at, to, fov } = this.#cam;
    const mix = (a: Shot["at"], b: Shot["at"]) =>
      a.map((v, i) => v + ((b[i] as number) - v) * k) as Shot["at"];
    this.#cam = { at: mix(at, goal.at), to: mix(to, goal.to), fov: fov + (goal.fov - fov) * k };
  }
  /** The circles, what stands over them, and in which of them one is. */
  #circles({ dt, her, up, calm, here, cam, page }: Now, far: number) {
    const chat = this.#chat;
    const chooses = this.#chooses;
    const over = this.#rests;
    this.#at = -1;
    this.#spots.forEach((s, i) => {
      const had = !!s.piece && !!chat && chat.order.findIndex((w) => w.id === s.piece?.id) < chat.got;
      const there = over ? i === 1 : chooses && !had && !!(s.reply ?? s.piece);
      s.choice.shown = here && there && far < 9;
      const [x, z] = onGround(s.at);
      const inside =
        s.choice.shown && this.#moved && this.#rest > RESTS && Math.hypot(her.x - x, her.z - z) < IN;
      if (inside) this.#at = i;
      s.choice.calls = !!s.piece && chat?.glows === s.piece.id;
      s.choice.step(dt, inside, calm);
      const now = { shown: s.choice.shown, off: false, inside: false };
      // Whoever plays covers a picture of somebody, so it goes.
      s.figure.step(dt, { ...now, shown: now.shown && s.over === "figure" && !inside }, calm);
      s.thing.step(dt, { ...now, shown: now.shown && s.over === "thing", inside }, calm);
      s.word.shown = s.choice.shown && s.over === "word";
      // Under whoever stands there, the word lies before them.
      place.set(x - (inside ? 0.62 : 0), inside ? 0.03 : up ? 0.5 : 0.4, z);
      s.word.step(dt, place, cam, page, calm);
    });
    if (this.#at !== this.#was && this.#at >= 0 && chooses) this.#enters(this.#spots[this.#at] as Spot);
    this.#was = this.#at;
  }
  /** One has stopped in a circle: its sentence or its word is heard. */
  #enters({ reply, piece, at }: Spot) {
    const chat = this.#chat;
    if (!chat) return;
    if (reply) return this.#speaksUp(reply.mine.id);
    if (!piece) return;
    const n = chat.got;
    if (chat.word(piece.id) !== "right") return this.#speaksUp(piece.id.replace(/^(an|a|some)-/, "only-"));
    this.#speaksUp(piece.id);
    this.#hands.sound("place");
    const it = this.#pieces[n];
    if (it) {
      it.from = at;
      it.t = -0.55;
      it.words.write(piece.word + (this.#stops(n) ?? ""));
    }
    if (chat.phase !== "mine") return;
    // It is whole: it is said to him, and he gives what was asked for.
    this.#t = -1.3;
    this.#said = false;
    this.#runs(GIVES);
  }
  /** The sign after a word of the sentence, as it is written there. */
  #stops(n: number) {
    const words = this.#chat?.reply?.mine.says.split(" ") ?? [];
    return words[n]?.match(/[,.!?]$/)?.[0];
  }
  /** Who speaks moves the mouth, and who listens looks and nods. */
  #acts(dt: number, calm: boolean) {
    const chat = this.#chat;
    const now = this.#speaks;
    if (now) {
      now.t += dt;
      if (now.t > long(now.clip) + 0.1) this.#speaks = null;
    }
    const open = (who: "his" | "mine") =>
      now?.who === who ? 0.12 + (0.88 * Number(mouths[now.clip]?.[Math.floor(now.t * MOUTH)] ?? 0)) / 9 : 0;
    const t = this.#t;
    const { phase, reply, turn } = chat ?? {};
    const sorry = turn?.id === "again" && phase === "ask";
    const then = phase === "then";
    const meets = onGround([(this.#her.z - FRIEND[1]) / 2, (FRIEND[0] - this.#her.x) / 2]);
    const a = this.#act;
    if (a) {
      a.side = this.#her.z - FRIEND[1] <= 0.5 ? "Left" : "Right";
      a.mouth = open("his");
      a.smile = sorry ? 0.45 : then || phase === "done" ? 1.05 : 0.75;
      a.wide = sorry && !this.#chooses ? 0.55 : 0;
      a.look[0] = this.#points && t < 1.5 ? -34 : 0;
      a.look[1] = a.look[0] ? -12 : 0;
      if (this.#points) a.at.set(...HAT);
      if (this.#gives) a.at.set(meets[0], 1.02 * TALL, meets[1]);
      a.does(this.#here ? this.#does() : [], calm);
    }
    const c = this.#child;
    if (c) {
      c.side = phase === "done" ? "Left" : "Right";
      c.mouth = open("mine");
      c.smile = 0.9;
      const mine: Mood[] = phase === "mine" && t > 0.2 && reply ? [reply.do?.[0] ?? "beat"] : [];
      if (this.#gives) {
        // It is taken, and comes closer to look at it.
        const closer = t > HANDS[1] ? Math.min(0.55, (t - HANDS[1]) * 1.1) : 0;
        place.set(this.#her.x, 1.12 * TALL, this.#her.z);
        c.at.set(meets[0], 1.02 * TALL, meets[1]).lerp(place, closer);
        c.does(t > 0.35 ? ["take"] : [], calm);
      } else c.does(phase === "done" && t < WAVES ? ["wave"] : mine, calm);
    }
  }
  /** What he does now. */
  #does() {
    const chat = this.#chat;
    if (!chat) return ["wave"] as const;
    const t = this.#t;
    const { phase, reply, turn } = chat;
    if (phase === "ask") {
      if (this.#chooses) return ["tilt"] as const;
      return turn.id === "again" ? (["scratch", "lean"] as const) : [turn.does];
    }
    if (phase === "mine") return t > 1.2 ? (["lean", "nod"] as const) : (["lean"] as const);
    if (phase === "done") return t < WAVES ? (["wave"] as const) : [];
    if (reply?.gives) return t < 1.5 ? (["give"] as const) : [];
    const mood = reply?.do?.[1];
    return t < long(`his-${reply?.his.id}`) + 0.8 && mood ? [mood] : (["tilt"] as const);
  }
  /** What was asked for goes from his hand to the other one. */
  #passes(dt: number, here: boolean, calm: boolean) {
    const gives = here && this.#gives && !!this.#act && !!this.#child;
    const id = this.#chat?.reply?.gives;
    const from = id ? [this.#models, this.#first].find((m) => m?.shapes.has(id)) : undefined;
    const shape = id && from?.shapes.get(id);
    if (gives && from && shape && this.#given !== shape) {
      this.#given = shape;
      this.#gift.lay(shape, from.painting);
    }
    this.#gift.step(dt, { shown: gives && !!shape, off: false, inside: false }, calm);
    if (gives && this.#act && this.#child) {
      const k = T.MathUtils.smoothstep(this.#t, ...HANDS);
      this.#gift.mesh.position.copy(this.#act.hand).lerp(this.#child.hand, k).y += 0.13;
    } else this.#gift.mesh.visible = false;
    const { id: turn, his } = this.#chat?.turn ?? {};
    const hat = here && !!his && (turn === "ask" || turn === "bye") && !!this.#first;
    this.#hat.step(dt, { shown: hat && !this.#chat?.builds, off: false, inside: false }, true);
  }
  /** One sentence at a time, over whoever says it. */
  #writes({ dt, her, up, calm, here, cam, page, look }: Now) {
    const chat = this.#chat;
    const t = this.#t;
    const [top, most] = [TOP[up ? 0 : 1], LETTERS[up ? 0 : 1]];
    const { phase, reply, turn } = chat ?? {};
    const then = phase === "then";
    const chooses = this.#chooses;
    const in_ = chooses ? this.#spots[this.#at]?.reply : null;
    const his = then ? reply?.his : phase === "ask" && this.#said ? turn?.his : undefined;
    if (his && !in_) this.#his.write(his.says, most);
    this.#his.shown =
      here &&
      look > 0.5 &&
      !!his &&
      !in_ &&
      (!then || t > 0.28) &&
      (this.#mine.gone > 0.3 || this.#his.shown);
    place.set(FRIEND[0], 2.13, FRIEND[1]);
    this.#his.step(dt, place, cam, page, calm, top);
    const says = phase === "mine" && t > BREATH && reply ? reply.mine : in_?.mine;
    // Upright, the head of whoever stands in front is where he is, so it is written on the ground.
    const low = up && !!in_ && this.#at === 1;
    if (says && !low) this.#mine.write(says.says, most);
    this.#mine.shown = here && !!says && !low && (phase === "mine" || this.#his.gone > 0.3);
    place.set(her.x - (in_ && this.#at === 1 ? 0.95 : 0), 2.2, her.z);
    this.#mine.step(dt, place, cam, page, calm, top);
    if (low && says) this.#low.write(says.says);
    this.#low.shown = here && low;
    place.set(her.x - 0.95, 0.02, her.z);
    this.#low.step(dt, place, cam, page, calm);
    this.#lines(dt, { up, calm, here, cam, page });
  }
  /** The words that were found come together on the ground, from left to right. */
  #lines(dt: number, { up, calm, here, cam, page }: Pick<Now, "up" | "calm" | "here" | "cam" | "page">) {
    const chat = this.#chat;
    const out = lineOut(up);
    const on = here && !!chat?.builds && (chat.phase === "ask" || (chat.phase === "mine" && this.#t < 0.3));
    this.#pieces.forEach((p, i) => {
      const mine = on && i < (chat?.got ?? 0);
      if (mine) p.t = calm ? 1 : Math.min(1, p.t + dt * 2);
      const fly = Math.max(0, p.t);
      // First out of the circles, and only then to its side, so that it crosses nothing.
      const forth = T.MathUtils.smoothstep(fly, 0, 0.6);
      const over = T.MathUtils.smoothstep(fly, 0.4, 1);
      const [x, z] = onGround([
        T.MathUtils.lerp(p.from[0], ROWS[up ? "up" : "wide"][i] as number, over),
        T.MathUtils.lerp(p.from[1], out, forth),
      ]);
      p.words.shown = mine && p.t > 0;
      place.set(x, 0.1 * Math.sin(Math.PI * forth), z);
      p.words.step(dt, place, cam, page, calm);
    });
  }
  /** He turns to whoever comes. */
  #stands(dt: number, up: boolean, far: number, cam: T.PerspectiveCamera) {
    const guest = this.#guest;
    this.#shade.visible = !!guest && far < FAR;
    if (!guest) return;
    // He is made of many parts, so he is drawn only where the camera looks.
    seen.setFromProjectionMatrix(eye.multiplyMatrices(cam.projectionMatrix, cam.matrixWorldInverse));
    body.center.set(FRIEND[0], 1, FRIEND[1]);
    guest.group.visible = far < FAR && seen.intersectsSphere(body);
    if (!guest.group.visible) return;
    const to = far < SOON ? Math.atan2(this.#her.x - FRIEND[0], this.#her.z - FRIEND[1]) : TURN;
    const by = Math.atan2(Math.sin(to - this.#turn), Math.cos(to - this.#turn));
    this.#turn += by * (1 - Math.exp(-dt * 4));
    const [x, z] = FRIEND;
    guest.move(dt, { x, y: 0, z, facing: this.#turn, speed: 0, turn: 0 }, { upright: up });
  }
  #frees(map: T.Texture | null) {
    map?.dispose();
    (map?.image as ImageBitmap | undefined)?.close();
  }
  dispose() {
    this.#gone = true;
    this.#his.dispose();
    this.#mine.dispose();
    this.#low.dispose();
    for (const s of this.#spots) s.word.dispose();
    for (const p of this.#pieces) p.words.dispose();
    for (const map of this.#drawn.values()) this.#frees(map);
    this.#shelves.dispose();
    this.#guest?.dispose();
  }
}
