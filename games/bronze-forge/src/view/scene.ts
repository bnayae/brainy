import { type Forge, HAMMER, PICKS, Strike, shots } from "@brainy/world/forge";
import type { Sound } from "@brainy/world/street";
import type { Town } from "@brainy/world/town";
import { lay, type Session, type State } from "../logic";
import { reasonDrawing } from "./reasons";

/** Bars lie to the right of the scales. */
const ASIDE = 0.26;
/** The middle of the door of the furnace, and which way it looks. */
const DOOR: [number, number, number] = [-2.1, 1.3, 1.15];
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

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
    // The hammer is in the hands of whoever plays, also when that changes in the middle.
    if (forge)
      town?.over((who) => {
        forge.held = new Strike(who, forge.blow, HAMMER);
        return forge.held;
      });
    this.#follow();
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
      town?.look(now.open ? shots.bench : null, "bench");
      if (!now.open) {
        forge?.halt();
        forge?.build(this.#session.plates);
      }
      forge?.idle(!now.open);
      forge?.guides(now.open ? "bench" : "leads");
    }
    if (was.made !== undefined && now.made < was.made) forge?.build(this.#session.plates);
    if (now.open && forge) this.#bench(forge, now, was);
    // Back to the parts: the hammer is put down.
    if (
      forge &&
      was.phase !== undefined &&
      was.phase !== now.phase &&
      (now.phase === "mix" || now.phase === "know")
    ) {
      void forge.take(false);
      if (now.open) town?.look(shots.bench);
      if (now.open) forge.guides("bench");
    }
    this.#why(now, was);
    if (was.phase === now.phase && was.open !== undefined) return;
    if (now.phase === "pour") void this.#pour(now);
    if (now.phase === "strike") void this.#strike(now, was.phase === "pour");
    if (now.phase === "fit") void this.#fit(now);
  }
  /** The reasons stand on the floor beside the anvil, and the player walks to one of them. */
  #why({ open, phase, order, why }: State, was: Partial<State>) {
    const town = this.#town;
    const reasons = order.why?.reasons;
    if (!town || !reasons) return;
    const asks = open && phase === "why";
    const asked = !!was.open && was.phase === "why";
    if (!asks) {
      if (asked) town.choose(null);
      return;
    }
    if (!asked) {
      void this.#forge?.take(false);
      town.look(shots.why);
      town.choose({ ...PICKS, draw: reasons.map((r) => reasonDrawing(r.draw)) });
      for (const i of why.wrong) town.chose(i, false);
    }
    if (why.picked === null || why.picked === was.why?.picked) return;
    const right = !!reasons[why.picked]?.right;
    town.chose(why.picked, right);
    if (!right) return;
    this.#sound.play("right");
    town.glad();
    this.#forge?.nods();
  }
  #bench(forge: Forge, now: State, was: Partial<State>) {
    const { phase, mix, order, know, test } = now;
    if (phase === "know") {
      if (was.phase === "know" && was.know?.at === know.at && was.open) return;
      const ask = order.know?.[know.at];
      const [a, b] = ask?.of ?? [];
      // From right to left, as the buttons under them: what lies there is pressed in the same place.
      forge.weigh(ask?.scale ? (b ?? null) : null, ask?.scale ? (a ?? null) : null);
      const n = ask?.of.length ?? 0;
      forge.bars(
        (ask?.of ?? []).map((metal, i) => ({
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
    forge.bars(lay(mix, sets).map((b) => ({ ...b, x: ASIDE - b.x })));
  }

  /** Whether what is being shown is still wanted: one may walk away in the middle of it. */
  #still(phase: State["phase"]) {
    const { state } = this.#session;
    return !this.#gone && state.open && state.phase === phase;
  }
  async #pour({ verdict, order, mix }: State) {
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
      const all = mix.copper + mix.tin;
      const want = order.ask.total ?? all;
      // While the metal runs the player goes to the anvil, and takes the hammer when the plate comes out of the mould.
      await forge.pour(verdict.cast, Math.min(1, Math.max(0.3, all / want)), () => {
        if (!this.#still("pour")) return;
        this.#town?.look(shots.strike);
        void forge.take(true);
        forge.shows("plate");
      });
      for (let i = 0; i < 40 && this.#still("pour") && this.#town && !this.#town.stands; i++) await wait(50);
      if (this.#still("pour")) this.#session.poured();
      return;
    }
    await wait(500);
    if (this.#still("pour")) this.#tell(verdict.right);
  }
  /** The plate lies there, and nothing happens until the player strikes. `lies`: it was cast just now, and is there. */
  async #strike({ verdict }: State, lies: boolean) {
    const forge = this.#forge;
    if (!verdict) return;
    await wait(0);
    if (forge && lies) {
      while (this.#still("strike") && !this.#session.state.struck) await wait(40);
      if (!this.#still("strike")) return;
      const says = { good: "clang", soft: "thud", brittle: "bell" } as const;
      await forge.test(verdict.cast, verdict.much, () => this.#sound.play(says[verdict.cast]));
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
  async #fit({ order }: State) {
    const [forge, town] = [this.#forge, this.#town];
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
