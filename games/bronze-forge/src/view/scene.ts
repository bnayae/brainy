import { type Forge, HAMMER, LETTERS, PICKS, STONES, Strike, shots, THINGS } from "@brainy/world/forge";
import type { Sound } from "@brainy/world/street";
import type { Town, View } from "@brainy/world/town";
import { lay, PAIR, type Place, type Session, type State } from "../logic";
import words from "../packs/origin.json";
import { barDrawing, placeDrawing, plateDrawing, reasonDrawing } from "./reasons";

/** Bars lie to the right of the scales. */
const ASIDE = 0.26;
/** The way down to where copper comes from. */
const MINE = "mine";
/** How long one stands before the opening until its lantern is lit, in milliseconds. */
const LIGHTS = 700;
/** The middle of the door of the furnace, and which way it looks. */
const DOOR: [number, number, number] = [-2.1, 1.3, 1.15];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/** Whoever plays is there at once, where this picture wants them, and so is the camera. */
const stands = (town: Town, view: View) => {
  const at = view.stand?.[town.tall ? "tall" : "wide"];
  if (at) town.put(at[0], at[1], at[2], view);
};
const wordOf = (place: Place) =>
  (({ ...words.where.choices, ...words.tin.choices }) as Record<Place, { word: string }>)[place].word;

/**
 * What the forge shows for what happens at the bench. It only follows the session, and tells it when something that takes
 * time is over. Without the 3D (`town` and `forge` are null) the same goes on, and only faster.
 */
export class Scene {
  #session: Session;
  #sound: Sound;
  #town: Town | null = null;
  #forge: Forge | null = null;
  #stop: () => void;
  #was: Partial<State> = {};
  #gone = false;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#stop = session.subscribe(() => this.#follow());
  }
  /** The place is ready, or gone. What was begun is shown as it stands. */
  attach(town: Town | null, forge: Forge | null) {
    this.#town = town;
    this.#forge = forge;
    this.#was = {};
    forge?.build(this.#session.plates);
    const { found, origin } = this.#session.state;
    // Whoever opened it once finds it open. And what one is asked about comes before one gets to the bench.
    if (found && origin?.at !== "open") town?.unlock(MINE);
    this.#brings();
    // The hammer is in the hands of whoever plays, also when that changes in the middle.
    if (forge)
      town?.over((who) => {
        forge.held = new Strike(who, forge.blow, HAMMER);
        return forge.held;
      });
    this.#follow();
  }
  /** The player looks into the plate, through a glass that stands over it. */
  inside(on: boolean) {
    if (this.#forge) this.#forge.inside = on;
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    const [town, forge] = [this.#town, this.#forge];
    if (was.open !== now.open) {
      // Which bar it is one answers on the floor, and for that the camera stands elsewhere.
      if (!now.open || !["know", "trial", "origin"].includes(now.phase))
        town?.look(now.open ? shots.bench : null, was.origin?.at === "open" ? undefined : "bench");
      if (!now.open) {
        forge?.halt();
        forge?.lies(null);
        forge?.build(this.#session.plates);
      }
      forge?.idle(!now.open);
      forge?.guides(now.open ? "bench" : "leads");
    }
    if (was.made !== undefined && now.made < was.made) forge?.build(this.#session.plates);
    if (was.script !== now.script) void forge?.makes(now.script.thing?.id ?? null);
    if (was.things !== now.things) void forge?.keeps(THINGS.filter((id) => now.things.includes(id)));
    if (now.made !== was.made) this.#brings();
    if (now.open && town && forge) this.#origin(town, forge, now, was);
    if (now.open && now.origin?.at === "melts" && was.origin?.at !== "melts") void this.#melt();
    if (now.open && forge) this.#bench(forge, now, was);
    // Back to the parts: the hammer is put down.
    if (
      forge &&
      was.phase !== undefined &&
      was.phase !== now.phase &&
      (now.phase === "mix" || now.phase === "know" || now.phase === "origin")
    ) {
      void forge.take(false);
      if (now.open && now.phase === "mix") town?.look(shots.bench);
      if (now.open) forge.guides("bench");
    }
    this.#asks(now);
    if (now.open && now.phase === "trial" && now.trial.at === "load" && was.trial?.at !== "load")
      void this.#load();
    if (now.open && now.phase === "try" && (!was.open || was.phase !== "try" || was.trying !== now.trying))
      void this.#try(now, !was.open);
    if (was.phase === now.phase && was.open !== undefined) return;
    if (now.phase === "pour") void this.#pour(now);
    if (now.phase === "strike") void this.#strike(now, was.phase === "pour");
    if (now.phase === "fit") void this.#fit(now);
  }
  /**
   * What one chooses from stands on the floor, and the player walks to it: the bars in front of the bench, and the
   * reasons beside the anvil.
   */
  #asks({ open, phase, order, know, trying, origin }: State) {
    const town = this.#town;
    if (!town) {
      this.#asked = null;
      return;
    }
    const choice = open ? this.#session.choice : null;
    if (this.#forge) this.#forge.asks = !!choice;
    if (!choice) {
      if (this.#asked) town.choose(null);
      this.#asked = null;
      return;
    }
    const ask = order.know?.[know.at];
    const guesses = this.#session.attempt?.guesses ?? [];
    const which =
      phase === "origin"
        ? origin?.at === "tin"
          ? "tin"
          : "origin"
        : phase === "try"
          ? guesses.length > 2
            ? "why"
            : "guess"
          : phase === "why" || phase === "trial"
            ? phase
            : ask?.scale
              ? "scale"
              : "bars";
    const id = `${order.id} ${phase} ${which} ${know.at} ${trying.at}`;
    const fresh = this.#asked?.id !== id;
    const was = fresh ? null : this.#asked;
    this.#asked = { id, wrong: choice.wrong, found: choice.found };
    if (fresh) {
      if (phase === "why" || phase === "try") void this.#forge?.take(false);
      if (phase !== "origin") town.look(shots[which]);
      const reasons = order.why?.reasons ?? [];
      const draw =
        phase === "origin"
          ? (origin?.of ?? []).map(placeDrawing)
          : phase === "why"
            ? reasons.map((r) => reasonDrawing(r.draw))
            : phase === "try"
              ? guesses.map((g) => reasonDrawing(g.draw))
              : phase === "trial"
                ? PAIR.map(plateDrawing)
                : (ask?.of ?? []).map((m) => barDrawing(m, !ask?.scale));
      const words = phase === "origin" ? origin?.of.map(wordOf) : undefined;
      town.choose({ ...PICKS[which], draw, ...(words && { words }) });
    }
    for (const i of choice.wrong) if (!was?.wrong.includes(i)) town.chose(i, false);
    if (choice.found < 0 || choice.found === was?.found) return;
    town.chose(choice.found, true);
    if (which === "scale") this.#forge?.tells();
    // Whoever comes back to what was answered already only sees it.
    if (fresh) return;
    this.#sound.play("right");
    if (phase === "why") town.glad();
    this.#forge?.nods();
  }
  /** What is asked on the floor now, and what was shown of the answers. */
  #asked: { id: string; wrong: readonly number[]; found: number } | null = null;

  /** One can go down to the mine now. */
  digs() {
    this.#brings();
  }
  /** What tells where metal comes from is there once it may be asked. */
  #brings() {
    const [town, forge] = [this.#town, this.#forge];
    const { made, found } = this.#session.state;
    if (!town || !forge || !made || found > 2 || !this.#session.digs) return;
    forge.finds((o) => town.adds(o)).catch((e) => console.warn("The stones can't come:", e));
  }
  /** Where the metals come from: what lies there, and from where one sees it. */
  #origin(town: Town, forge: Forge, { origin }: State, was: Partial<State>) {
    const old = was.open ? was.origin : null;
    if (!origin) {
      if (!old) return;
      forge.lies(null);
      // Whoever stood before the opening is at the bench again.
      if (old.at === "open") stands(town, shots.bench);
      return;
    }
    const { at, look, right } = origin;
    if (at === old?.at && look === old.look && right === old.right) return;
    if (at !== old?.at) {
      forge.weigh(null, null);
      forge.lies(at === "ore" ? "ore" : at === "tin" ? "tin" : at === "melts" ? "ore" : "bench");
      if (at === "where" || at === "stone" || at === "tin")
        forge.bars([
          { metal: "copper", x: STONES.copper, z: 0.05, size: 1.25 },
          { metal: "tin", x: STONES.tinned, z: 0.05, size: 1.25 },
        ]);
      if (at === "ore") forge.clear();
      if (at === "open") {
        stands(town, shots.mouth);
        void wait(LIGHTS).then(() => {
          if (this.#gone) return;
          this.#town?.unlock(MINE);
          this.#sound.play("enter");
        });
        return;
      }
    }
    if (look === "stone" || look === "jug" || look === "tinstone") town.look(shots[look]);
    else if (at === "stone") town.look(shots.stone);
    else if (at === "ore" || at === "melts") town.look(shots.ore);
    else if (at === "tin") town.look(right ? shots.tinstone : shots.tin);
    else town.look(shots.origin);
  }
  /** The stones go into the fire, and a bar comes out. */
  async #melt() {
    if (this.#forge) {
      this.#sound.play("throw");
      await this.#forge.smelt(() => this.#sound.play("pour"));
      await wait(700);
    } else await wait(500);
    const { open, origin } = this.#session.state;
    if (this.#gone || !open || origin?.at !== "melts") return;
    this.#sound.play("right");
    this.#session.melted();
  }

  #bench(forge: Forge, now: State, was: Partial<State>) {
    const { phase, mix, order, know, test, trial, script } = now;
    if (phase === "trial") {
      if (was.phase === phase && was.open) return;
      // Whoever comes back to what was weighed already sees it as it lies.
      forge.weigh(null, null);
      forge.clear();
      forge.pair(true, trial.at === "seen" || trial.at === "look");
      forge.guides("pair");
      this.#town?.look(shots.trial);
      return;
    }
    forge.pair(false);
    if (phase === "origin") return;
    if (phase === "know") {
      if (was.phase === "know" && was.know?.at === know.at && was.open) return;
      const ask = order.know?.[know.at];
      const [a, b] = ask?.of ?? [];
      // From right to left, as the circles before them.
      forge.weigh(ask?.scale ? (b ?? null) : null, ask?.scale ? (a ?? null) : null);
      // Those that are weighed lie only there.
      const lie = ask?.scale ? [] : (ask?.of ?? []);
      const n = lie.length;
      forge.bars(
        lie.map((metal, i) => ({
          metal,
          x: ASIDE - (i - (n - 1) / 2) * 0.66,
          z: 0.05,
          size: 1.25,
        })),
      );
      return;
    }
    if (phase !== "mix") return;
    if (was.phase !== "mix" || !was.open) {
      forge.weigh(null, null);
      if (was.phase !== "know") forge.clear();
      forge.shows("bars");
    } else if (was.mix === mix && was.hints === now.hints && was.order === order) return;
    // A second hint puts them in sets.
    const sets = !test && (order.sets || now.hints > 0);
    if (was.open && (was.hints ?? 0) < now.hints) forge.shows("bars");
    forge.bars(lay(script, mix, sets).map((b) => ({ ...b, x: ASIDE - b.x })));
  }

  /** The same weight comes down on both plates. */
  async #load() {
    if (this.#forge) await this.#forge.load(() => this.#sound.play("thud"));
    else await wait(500);
    if (!this.#still("trial")) return;
    if (this.#session.state.trial.guess === "cooled") this.#sound.play("right");
    this.#session.weighed();
  }
  /** From where one sees the anvil. In a mirror one wants to see oneself, and nothing stands beside a flower. */
  #from(view: (typeof shots)["strike"]) {
    const id = this.#session.state.script.thing?.id;
    return id === "mirror" ? shots.mirror : id === "flower" ? shots.strike : view;
  }
  /** What a thing is good for: first it stands there, then the hammer waits, and then one sees. `back`: one came back to it. */
  async #try({ trying }: State, back: boolean) {
    const [forge, town, attempt] = [this.#forge, this.#town, this.#session.attempt];
    if (!attempt) return;
    const { id, guesses } = attempt;
    const bench = id === "cost" && trying.step !== "guess";
    if (trying.step === "press" || trying.step === "seen")
      town?.look(bench ? shots.coins : this.#from(shots.beside));
    if (forge && back) await forge.makes(this.#session.state.script.thing?.id ?? null);
    if (trying.step === "seen") {
      if (back) forge?.tried(id);
      return;
    }
    // Only who strikes needs the hammer.
    if (trying.step === "press") void forge?.take(!attempt.act);
    if (trying.step !== "show") return void forge?.stands(back);
    if (forge) {
      town?.look(bench ? shots.coins : this.#from(shots.beside));
      if (bench) this.#sound.play("pour");
      await forge.tries(id, (says) => this.#sound.play(says));
    } else await wait(500);
    if (!this.#still("try")) return;
    if (trying.guess !== null && guesses[trying.guess]?.right) this.#sound.play("right");
    this.#session.shown();
  }
  /** Whether what is being shown is still wanted: one may walk away in the middle of it. */
  #still(phase: State["phase"]) {
    const { state } = this.#session;
    return !this.#gone && state.open && state.phase === phase;
  }
  async #pour({ verdict, order, mix, script }: State) {
    const forge = this.#forge;
    if (!verdict) return;
    if (forge) {
      this.#town?.look(shots.pour);
      // The character lights the furnace, each in its own way.
      await Promise.race([this.#town?.power(DOOR, 0.95), wait(2600)]);
      if (!this.#still("pour")) return;
      this.#town?.look(shots.runs);
      forge.guides("anvil");
      this.#sound.play("pour");
      const all = mix.base + mix.extra;
      const want = order.ask.total ?? all;
      // While the metal runs the player goes to the anvil, and takes the hammer when the plate comes out of the mould.
      const comes = () => {
        if (!this.#still("pour")) return;
        this.#town?.look(this.#from(shots.strike));
        void forge.take(true);
        forge.shows("plate");
      };
      const of = mix.extra ? (mix.base ? script.made : script.of.extra) : script.of.base;
      if (script.thing) await forge.makes(script.thing.id);
      if (!this.#still("pour")) return;
      await forge.pour(
        verdict.cast,
        Math.min(1, Math.max(0.3, all / want)),
        comes,
        LETTERS[of],
        verdict.much,
      );
      for (let i = 0; i < 40 && this.#still("pour") && this.#town && !this.#town.stands; i++) await wait(50);
      if (this.#still("pour")) this.#session.poured();
      return;
    }
    await wait(500);
    if (this.#still("pour")) this.#tell(verdict.right);
  }
  /** The plate lies there, and nothing happens until the player strikes. `lies`: it was cast just now, and is there. */
  async #strike({ verdict, script }: State, lies: boolean) {
    const forge = this.#forge;
    if (!verdict) return;
    await wait(0);
    if (forge && lies) {
      while (this.#still("strike") && !this.#session.state.struck) await wait(40);
      if (!this.#still("strike")) return;
      const says = { good: "clang", soft: "thud", brittle: "bell" } as const;
      await forge.test(verdict.cast, verdict.much, () =>
        this.#sound.play((script.thing?.sounds ?? says)[verdict.cast]),
      );
    }
    if (this.#still("strike")) this.#tell(verdict.right);
  }
  /** What came out is told. */
  #tell(right: boolean) {
    if (right) {
      this.#sound.play("right");
      this.#town?.glad();
      this.#forge?.nods();
    }
    this.#session.cast();
  }
  async #fit({ order, script }: State) {
    const [forge, town] = [this.#forge, this.#town];
    if (forge && script.thing) {
      town?.look(shots.giant);
      await wait(700);
      if (!this.#still("fit")) return;
      this.#sound.play("throw");
      await forge.fits();
      if (!this.#still("fit")) return;
      this.#sound.play("clang");
      await wait(1500);
      if (!this.#still("fit")) return;
      town?.look(shots.bench);
    }
    if (forge && order.plate) {
      town?.look(shots.giant);
      await wait(700);
      if (!this.#still("fit")) return;
      void forge.take(false);
      this.#sound.play("throw");
      await forge.fit(order.plate);
      if (!this.#still("fit")) return;
      this.#sound.play("clang");
      const last = this.#session.state.made + 1 >= this.#session.count;
      forge.wave(last ? 6 : 1.6);
      await wait(last ? 5200 : 1500);
      if (!this.#still("fit")) return;
      town?.look(shots.bench);
    }
    if (this.#still("fit")) this.#session.fitted();
  }
}
