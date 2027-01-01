import * as T from "three";
import type { PlaceScene } from "../scene";
import { type Friend, one } from "./friends";
import { Model, own } from "./goods";
import { answerOf, helps, NONE, over } from "./helps";
import { Kit } from "./kit";
import { type Amid, type Lacks, midst, type Rings, type When, whens } from "./midst";
import { Shelves } from "./models";
import { mixed } from "./rounds";
import { DONE } from "./sofar";
import { plain } from "./spots";
import type { Hands, Now, Shot } from "./stage";
import { type Beat, type Question, Station } from "./station";
import type { Tenses } from "./tenses";

/** A strip on the ground behind the stall, into the street as time goes: the coloured part is as long as somebody does it. */
const X = 5.6;
/** Its nearer end. */
const Z = -5.6;
const [BEGINS, ENDS] = [Z - 1.7, Z - 8.1];
const [FROM, TO] = [Z, Z - 9.8];
const WIDE = 1.5;
/** Before each of the three times is a circle. */
const ASIDE = -2.1;
const MIDDLE = (BEGINS + ENDS) / 2;
const AT: Record<When, number> = { starts: BEGINS, midst: MIDDLE, stops: ENDS };
/** Whoever doesn't run does it beside the strip. */
const BESIDE = [X + 1.9, MIDDLE - 0.6] as const;
/** Where one comes to. */
export const BELL = [X - 2.7, Z + 0.3] as const;
/** How fast time goes, in metres a second, and how long the bell swings, in seconds. */
const FAST = 2.3;
const SWINGS = 1.6;
const DOTS = [192, 1254] as const;

/** When something happened while something else was going on: one puts the bell on the strip of time. */
export class Bell extends Station<Amid> {
  readonly middle = [X, MIDDLE] as const;
  readonly next = {
    of: "הדלת",
    text: "עכשיו אל מה שכבר נעשה, ורואים אותו.",
    at: DONE,
    opens: "done",
  } as const;
  readonly #kit: Kit;
  readonly #shelves: Shelves;
  readonly #strip: T.Mesh;
  readonly #light: T.Mesh<T.PlaneGeometry, T.ShaderMaterial>;
  readonly #glows = { value: 0 };
  readonly #bell = new Model();
  #her: Friend | undefined;
  #big = 0;
  /** Where the bell is, and where time is, in metres into the street. Nothing: time stands. */
  #rings: When | null = null;
  #time: number | null = null;
  #rang = 9;
  #pick = -1;

  constructor(scene: PlaceScene, hands: Hands, signal: AbortSignal) {
    super(
      hands,
      "bell",
      whens.map((w) => [X + ASIDE, AT[w]] as const),
    );
    this.#kit = new Kit(scene);
    this.#shelves = new Shelves(signal);
    this.#strip = this.#kit.mesh(
      new T.PlaneGeometry(WIDE, FROM - TO).rotateX(-Math.PI / 2).translate(X, 0.022, (FROM + TO) / 2),
      this.#kit.painted(strip()),
    );
    this.#light = new T.Mesh(
      new T.PlaneGeometry(WIDE + 0.5, 0.9).rotateX(-Math.PI / 2),
      new T.ShaderMaterial({
        transparent: true,
        depthWrite: false,
        blending: T.AdditiveBlending,
        uniforms: { much: this.#glows },
        vertexShader:
          "varying vec2 q;void main(){q=uv*2.-1.;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}",
        fragmentShader:
          "uniform float much;varying vec2 q;void main(){float a=smoothstep(1.,0.,abs(q.y))*smoothstep(1.,.8,abs(q.x));gl_FragColor=vec4(vec3(1.,.9,.6)*a*much,1.);}",
      }),
    );
    this.#light.position.set(X, 0.04, FROM);
    this.#light.renderOrder = 2;
    this.#bell.mesh.visible = false;
    this.ground.add(this.#strip, this.#light, this.#bell.mesh);
  }
  override takes(friends: readonly Friend[], mine: boolean) {
    if (mine && !this.mine) {
      this.#her = one(friends, [X, BEGINS]);
      void this.#things();
    }
    super.takes(friends, mine);
  }
  async #things() {
    const shelf = await this.#shelves.bring("past");
    const shape = shelf?.shapes.get("bell");
    if (!shelf || !shape) return;
    const { x, y, z } = this.#bell.lay(shape, shelf.painting);
    this.#big = 0.95 / Math.max(x, y, z);
  }
  protected all({ midst: { asks } }: Tenses) {
    return asks;
  }
  protected over(up: boolean) {
    return up ? ([X - 0.6, 0.9, Z - 11.9] as const) : ([X - 6.2, 0.5, Z - 4.7] as const);
  }
  holds(x: number, z: number, was: boolean, still: boolean) {
    const more = was ? 0.6 : 0;
    return (
      !!this.tenses &&
      x > X - 3.9 - more &&
      x < X + 2.8 + more &&
      z < Z + 1.7 + more &&
      z > TO - more &&
      (was || still)
    );
  }
  view(up: boolean): Shot {
    return up
      ? { at: [X - 1.2, 8.4, Z + 6.5], to: [X - 0.5, 0, Z - 5.6], fov: 56 }
      : { at: [X - 1.6, 7.6, Z + 4.1], to: [X - 1.3, 0, Z - 5.8], fov: 50 };
  }
  facing(x: number, z: number) {
    return Math.atan2(X - x, MIDDLE - z);
  }
  get #runs() {
    return this.now?.act === "run";
  }
  #knows(when: When) {
    const asks = midst.asks.filter((a) => a.kind === "bell" && a.when === when);
    return this.met(when) || asks.some((a) => this.met(a.id));
  }
  /** One thing in the middle of another, in one look. */
  protected override sums() {
    return {
      name: `${own("was")} ו-${own("ing")}: היא הייתה באמצע`,
      under: [null, "She {was}\nrunn{ing}", null],
    };
  }
  /** The first time a friend shows how one plays, and what is new comes with its meaning. */
  protected override teaches(now: Amid): readonly Beat[] {
    if (now.kind !== "bell") return [];
    const first = this.fresh;
    const beats: Beat[] = [];
    const rest = () => {
      this.#rings = null;
      this.#time = null;
      this.#her?.does(null);
      if (this.#runs) this.#her?.put(X, BEGINS);
      else this.#her?.put(...BESIDE);
    };
    if (first) {
      const when = now.when === "midst" ? "starts" : "midst";
      const { text: shows, clip } = midst.says(now.act, when);
      const guide = this.comes([X - 5.6, Z - 0.3]);
      beats.push(
        ...this.demo({
          friend: guide.friend,
          from: [X - 3.3, Z - 1.5],
          of: whens.indexOf(when),
          shows,
          clip,
          goes: "ורצים אל המקום של הפעמון",
          good: midst.means(now.act, when),
          begins: () => {
            rest();
            guide.in();
          },
          acts: {
            name: "לוחצים, והזמן עובר",
            text: "",
            shows,
            lasts: (FROM - TO) / FAST + 0.5,
            begins: () => {
              this.hands.sound("place");
              this.#go(when);
            },
          },
          ends: () => {
            rest();
            this.meets(when);
            guide.out();
          },
        }),
      );
    }
    if (!this.#knows(now.when)) {
      const { text, clip } = midst.says(now.act, now.when);
      beats.push({
        name: midst.means(now.act, now.when),
        text: "",
        shows: text,
        clip,
        lasts: 3.4,
        begins: () => {
          rest();
          this.meets(now.when);
        },
      });
    }
    return beats;
  }
  protected plays() {
    const now = this.now;
    const her = this.#her;
    if (!now || !her || this.phase === "acts") return;
    if (this.#runs) her.put(X, BEGINS);
    else her.put(...BESIDE);
    const gap = now.kind === "gap" && this.phase !== "done" && !this.proof;
    her.does(gap ? now.act : null);
    if (now.kind === "bell" && !this.proof && this.phase === "ask") this.#rings = null;
    if (this.phase === "done") this.#rings = "midst";
  }
  /** Time goes on, and the bell rings where it is. */
  #go(when: When) {
    this.#rings = when;
    this.#time = FROM;
    this.#rang = 9;
  }
  protected answer(now: Amid) {
    return answerOf.bell(now);
  }
  protected override extra(now: Amid) {
    return now.kind === "gap" && now.what === "rang" ? over() : null;
  }
  /** At the end of an example one sees when it rings. */
  protected override turns(step: number, now: Amid | null) {
    if (now?.kind !== "bell") return;
    if (step === 2) return this.#go(now.when);
    this.#rings = this.#time = null;
    this.plays();
  }
  protected ask(now: Amid): Question {
    this.#time = null;
    this.#rings = now.kind === "gap" ? "midst" : null;
    if (now.kind === "gap") return this.#missing(now);
    return this.#where(now);
  }
  #where(now: Rings): Question {
    const { act, when } = now;
    const line = midst.says(act, when);
    const means = midst.means(act, when);
    return {
      name: "מתי צלצל הפעמון?",
      text: "רצים אל המקום שלו. הפס האדום: הזמן שבו היא עושה את זה.",
      shows: line.text,
      whole: line.text,
      asks: line.clip,
      told: line.clip,
      choices: ["", "", ""],
      right: whens.indexOf(when),
      ...helps.bell(now),
      each: (i) => midst.says(act, whens[i] as When).clip,
      good: `נכון. ${means}.`,
      bad: (i) => {
        const other = midst.says(act, whens[i] as When);
        return {
          name: "לא, זה מה שראינו:",
          text: `${midst.means(act, whens[i] as When)}.`,
          clip: other.clip,
        };
      },
    };
  }
  #missing(now: Lacks): Question {
    const { what, many } = now;
    const { text, whole, of } = midst.missing(now);
    const order = mixed(of, this.random);
    const choices = order.length === 2 ? [order[0] as string, null, order[1] as string] : order;
    const right = own(of[0] as string);
    const why =
      what === "was"
        ? `${right}, כי זה היה, ${many ? "והם כמה" : "והיא אחת"}.`
        : what === "ing"
          ? `${own("was")} ו-${own("ing")} ביחד: היא הייתה באמצע.`
          : `${right}, כי גם הצלצול כבר היה.`;
    return {
      name: "מה חסר? רצים אל המילה",
      text: "",
      shows: text,
      whole: whole.text,
      asks: whole.clip,
      told: whole.clip,
      choices,
      right: choices.indexOf(of[0] as string),
      ...helps.bell(now),
      good: `נכון. ${why}`,
      bad: (i) => ({
        name: own(choices[i] ?? ""),
        text:
          what === "was"
            ? many === (choices[i] === "are")
              ? "זה למה שקורה עכשיו. וכאן זה כבר היה."
              : "סופרים: אחת, או כמה? מקשיבים שוב."
            : what === "ing"
              ? `אחרי ${own("was")} באה ${own("ing")}. מקשיבים שוב.`
              : "זה למה שקורה שוב ושוב. מקשיבים שוב.",
      }),
    };
  }
  /** The bell rings at another time, and so another sentence is true. */
  protected prove(now: Amid): Question | null {
    if (now.kind !== "bell" || now.when === "stops" || now.act === "read") return null;
    const { act } = now;
    const when = now.when === "midst" ? "starts" : "midst";
    const [yes, no] = [midst.says(act, when), midst.says(act, now.when)];
    const first = this.random() < 0.5;
    const short = (text: string) => text.replace(" when", "\nwhen");
    this.#go(when);
    return {
      name: "ועכשיו? מה נכון?",
      text: "מסתכלים מתי הוא מצלצל, ורצים אל המשפט הנכון.",
      shows: "",
      whole: yes.text,
      asks: first ? `${yes.clip} ${no.clip}` : `${no.clip} ${yes.clip}`,
      told: yes.clip,
      choices: first ? [short(yes.text), null, short(no.text)] : [short(no.text), null, short(yes.text)],
      right: first ? 0 : 2,
      hints: [
        when === "midst" ? "כשהפעמון צלצל, היא כבר התחילה?" : "מה היה קודם: הצלצול, או מה שהיא עשתה?",
        "באמצע: היא התחילה קודם. התחילה: קודם צלצל הפעמון.",
      ],
      shown: NONE,
      good: `נכון. ${midst.means(act, when)}.`,
      bad: () => ({
        name: own(plain(no.text)),
        text: `זה היה קודם: ${midst.means(act, now.when)}. ועכשיו?`,
        clip: no.clip,
      }),
    };
  }
  override act() {
    if (this.shows) return super.act();
    const now = this.now;
    if (now?.kind === "bell" && !this.proof && this.phase === "ask" && this.at >= 0) {
      this.#pick = this.at;
      this.phase = "acts";
      this.hands.say("");
      this.hands.sound("place");
      return this.#go(whens[this.at] as When);
    }
    if (this.phase === "acts") return;
    // Whoever wants to hear the two sentences again sees it once more too.
    if (this.proof && this.at < 0 && this.phase === "ask" && this.#rings) this.#go(this.#rings);
    super.act();
  }
  override step(now: Now) {
    super.step(now);
    const { dt, her, here, calm } = now;
    const near = Math.hypot(her.x - X, her.z - MIDDLE) < 34 && !!this.tenses;
    // While another sentence is read it isn't a part of the picture: it sinks into the ground.
    this.#strip.position.y +=
      ((now.free || here ? 0 : -0.1) - this.#strip.position.y) * (1 - Math.exp(-dt * 6));
    this.#strip.visible = near && this.#strip.position.y > -0.05;
    if (!here && this.phase === "acts") {
      this.phase = "ask";
      this.#time = null;
      this.plays();
    }
    this.#goes(dt);
    this.#rang += dt;
    this.#glows.value += ((this.#time === null ? 0 : 0.8) - this.#glows.value) * (1 - Math.exp(-dt * 8));
    this.#light.visible = near && this.#glows.value > 0.02;
    this.#light.position.z = this.#time ?? TO;
    const mesh = this.#bell.mesh;
    mesh.visible = near && this.mine && !!this.#rings && this.#big > 0;
    if (!mesh.visible || !this.#rings) return;
    const swing = calm ? 0 : 0.5 * Math.max(0, 1 - this.#rang / SWINGS) * Math.sin(this.#rang * 15);
    mesh.scale.setScalar(this.#big);
    mesh.rotation.set(0, 0.3, swing);
    mesh.position.set(X - WIDE / 2 - 0.25, 1.05, AT[this.#rings] - 0.5);
  }
  #goes(dt: number) {
    if (this.#time === null) return;
    const now = this.now;
    const was = this.#time;
    this.#time -= dt * FAST;
    const passed = (z: number) => was > z && (this.#time as number) <= z;
    const ring = this.#rings && AT[this.#rings];
    if (ring && passed(ring)) {
      this.#rang = 0;
      this.hands.say("bell");
    }
    const does = this.#time <= BEGINS && this.#time > ENDS;
    const her = this.#her;
    if (now && her) {
      if (this.#runs) her.runs(Math.min(BEGINS, Math.max(ENDS, this.#time)), does ? FAST : 0);
      else if (does !== (her.act === now.act)) her.does(does ? now.act : null);
    }
    if (this.#time > TO) return;
    this.#time = null;
    if (this.phase === "acts") this.settle(this.#pick);
  }
  override dispose() {
    super.dispose();
    this.#kit.dispose();
    this.#light.geometry.dispose();
    this.#light.material.dispose();
    this.#shelves.dispose();
  }
}

/** The strip: pale where nothing happens yet or any more, and a warm red with arrows as long as it goes on. */
function strip() {
  const [w, h] = DOTS;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const c = canvas.getContext("2d") as CanvasRenderingContext2D;
  /** From metres into the street to dots from the top, where the end is. */
  const y = (z: number) => ((z - TO) / (FROM - TO)) * h;
  c.fillStyle = "#e9dcbb";
  c.fillRect(0, 0, w, h);
  const g = c.createLinearGradient(0, y(ENDS), 0, y(BEGINS));
  g.addColorStop(0, "#d4553f");
  g.addColorStop(1, "#b93a33");
  c.fillStyle = g;
  c.fillRect(0, y(ENDS), w, y(BEGINS) - y(ENDS));
  c.fillStyle = "rgba(255,240,214,.42)";
  for (let z = BEGINS - 0.7; z > ENDS + 0.3; z -= 0.95) {
    c.beginPath();
    c.moveTo(w / 2, y(z) - 26);
    c.lineTo(w / 2 + 40, y(z) + 14);
    c.lineTo(w / 2, y(z) + 2);
    c.lineTo(w / 2 - 40, y(z) + 14);
    c.fill();
  }
  c.fillStyle = "#fff8e6";
  for (const z of [BEGINS, ENDS]) c.fillRect(0, y(z) - 5, w, 10);
  c.strokeStyle = "#4a3a2c";
  c.lineWidth = 8;
  c.strokeRect(4, 4, w - 8, h - 8);
  c.strokeStyle = "#fff8e6";
  c.lineWidth = 6;
  c.strokeRect(11, 11, w - 22, h - 22);
  return canvas;
}
