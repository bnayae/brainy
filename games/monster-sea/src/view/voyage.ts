import { berths, type Sea, ways } from "@brainy/world/sea";
import type { Sound } from "@brainy/world/street";
import { HEADS, type Session, type State, wholeOf } from "../logic";

/** How long she takes to begin and to stop swallowing or blowing, in seconds. */
const TURNS = 0.4;
/** Which head brings the boat back: the biggest. */
const BRINGS = 1;
const wait = (ms: number) => new Promise<void>((done) => setTimeout(done, ms));

/**
 * What the sea shows for what happens in the game, and what the sea tells the game. It only follows the session. Without
 * the 3D (`sea` is null) the same goes on, and only faster.
 */
export class Voyage {
  readonly #session: Session;
  readonly #sound: Sound;
  readonly #stop: () => void;
  #sea: Sea | null = null;
  #was: State;
  #gone = false;
  /** Counts what was begun, so that what is over already says nothing. */
  #turn = 0;
  /** How clearly the line around her water is seen, and the clock. */
  #line = 1;
  #clock = 0;
  #pull = 0;
  #blow = 0;
  /** The boat is led by what is shown now, such as her mouth. */
  #busy = false;
  #pause = false;
  /** Somebody steers. Whoever draws the buttons wants to know. */
  onHand?: (hand: boolean) => void;
  /** The boat is on its way to where the next thing is asked, or it was taken. */
  onBusy?: (busy: boolean) => void;

  constructor(session: Session, sound: Sound) {
    this.#session = session;
    this.#sound = sound;
    this.#was = session.state;
    this.#stop = session.subscribe(() => this.#follow());
  }
  dispose() {
    this.#gone = true;
    this.#stop();
  }
  /** The sea is ready, or gone. What is in the middle is shown as it stands. */
  attach(sea: Sea | null) {
    this.#sea = sea;
    this.#stands();
  }
  /** Something is read over the sea, so all of it waits. */
  set pause(on: boolean) {
    this.#pause = on;
    this.#waits();
  }
  /** Here and not in `tick`, which doesn't come any more once the sea waits. */
  #waits() {
    if (this.#sea) this.#sea.still = this.#pause || this.#session.still;
  }
  #led(on: boolean) {
    this.#busy = on;
    this.onBusy?.(on);
  }
  /** At which berth the boat is in a round. Past the last one there is none: it waits where that way began. */
  get #berth() {
    const { round, done } = this.#session.state;
    return round.kind === "cross" ? Math.min(3, round.from + (done ? 1 : 0)) : 0;
  }
  /** Where a way past the whirlpool ends. */
  get #end() {
    const { round } = this.#session.state;
    if (round.kind !== "cross") return null;
    const last = ways[round.from]?.at(-1);
    const b = berths[round.from + 1];
    return b ? ([b.x, b.z] as const) : (last ?? null);
  }
  get #hungry() {
    return this.#session.state.fed.length < HEADS;
  }
  /** Everything as it is when nothing moves. */
  #stands() {
    const s = this.#session.state;
    this.#turn++;
    this.#led(false);
    this.#was = s;
    const sea = this.#sea;
    if (!sea) return;
    this.#waits();
    sea.put(this.#berth);
    sea.away = this.#hungry ? 0 : 1;
    sea.look = s.round.kind === "feed" ? "heads" : "above";
    this.#line = this.#hungry ? 1 : 0;
    this.#clock = s.clock ? 1 : 0;
    if (s.round.kind === "cross") sea.dial.beats = s.round.beats;
    this.onHand?.(false);
  }

  // ---- Every moment

  tick(dt: number) {
    const sea = this.#sea;
    const g = this.#session;
    if (this.#pause) return;
    g.tick(dt);
    if (!sea) return;
    const s = g.state;
    const carried = this.#busy && s.missed === "carried";
    sea.minds.forEach((m, i) => {
      // One that has eaten still comes, only not so far: without it the order would have a hole.
      m.down = carried || g.down !== i ? 0 : s.fed.includes(i) ? 0.5 : 1;
      m.fed += ((s.fed.includes(i) ? 1 : 0) - m.fed) * Math.min(1, dt * 2);
      m.marked = s.round.kind === "feed" && !s.done && s.mark === i && !s.fed.includes(i) ? 1 : 0;
    });
    // While her heads are what matters, the whirlpool is only heard of: it goes on by itself, and slowly.
    const b = g.breath ?? { does: "swallows", gone: 1, long: 2 };
    const near = g.breath ? 1 : 0.7;
    const on = (what: string) => (b.does === what ? near : 0);
    const k = Math.min(1, dt / TURNS);
    this.#pull += (on("swallows") - this.#pull) * k;
    this.#blow += (on("blows") - this.#blow) * k;
    sea.breath(this.#pull, this.#blow);
    this.#line += ((this.#hungry ? 1 : 0) - this.#line) * Math.min(1, dt * 1.5);
    sea.rings(this.#line, 0);
    // Once one is past it shows why: all of our way lies where she doesn't swallow.
    const shows = s.round.kind === "cross" && (s.clock || s.done) && !sea.hand;
    this.#clock += ((shows ? 1 : 0) - this.#clock) * Math.min(1, dt * 3);
    sea.dial.seen = this.#clock;
    if (s.round.kind !== "cross") return;
    const end = this.#end;
    if (sea.hand && !s.done && !this.#busy && end && Math.hypot(sea.at.x - end[0], sea.at.z - end[1]) < 2.4)
      g.passed();
    sea.dial.now = g.part;
    const long = s.round.crossing / wholeOf(s.round.beats);
    const touched = s.missed === "caught" && g.caught !== null;
    sea.dial.arc(s.arc, long, touched);
    const [from, to] = touched ? this.#red(s.arc, long) : [-1, -1];
    sea.dial.caught(from, to);
  }
  /** Which part of our way is red, as it was caught. */
  #red(arc: number, long: number): [number, number] {
    const r = this.#session.state.round;
    if (r.kind !== "cross") return [-1, -1];
    const from = (this.#session.caught ?? 0) / wholeOf(r.beats);
    return [(arc + from) % 1, (arc + long) % 1];
  }

  // ---- What the sea tells

  /** Somebody took the helm: nothing leads the boat any more. */
  hand() {
    this.#led(false);
    this.#session.hand();
    const sea = this.#sea;
    if (sea) sea.look = "behind";
    this.onHand?.(true);
  }
  /** The boat goes back to where it waits, by itself. */
  async helm() {
    const sea = this.#sea;
    if (!sea || this.#busy) return;
    const turn = ++this.#turn;
    this.#led(true);
    this.onHand?.(false);
    sea.look = this.#session.state.round.kind === "feed" ? "heads" : "above";
    await sea.goTo(this.#berth);
    if (turn === this.#turn) this.#led(false);
  }
  /** To the boat that leads to the sailing. True: it is there, and nobody took the helm on the way. */
  async across() {
    const sea = this.#sea;
    if (!sea || this.#busy) return false;
    const turn = ++this.#turn;
    this.#session.point(null);
    this.#session.hand();
    this.#led(true);
    sea.look = "behind";
    const whole = await sea.across();
    if (this.#gone || turn !== this.#turn) return false;
    this.#led(false);
    if (!whole) return false;
    this.onHand?.(true);
    return true;
  }
  hers() {
    if (!this.#hungry || this.#busy) return;
    this.#session.carried();
  }
  reach() {
    const g = this.#session;
    if (this.#busy || g.state.round.kind !== "cross" || g.state.done) return;
    // Only while she really swallows, and not while she only begins to.
    if (g.breath?.does === "swallows" && g.breath.gone > 0.5) g.taken();
  }

  // ---- What the game tells

  #follow() {
    const now = this.#session.state;
    const was = this.#was;
    this.#was = now;
    const sea = this.#sea;
    this.#waits();
    if (now.flies && now.flies !== was.flies && now.round.kind === "feed") {
      void sea?.feed(now.flies.head, now.round.flight, now.flies.hit);
      if (!sea) this.#sound.play("throw");
    }
    // Another round, or the same one with other heads and other times.
    if (now.round !== was.round) return void this.#begins(was);
    if (now.missed === "carried" && now.misses !== was.misses) void this.#carried();
    if (now.phase !== was.phase) {
      if (now.phase === "goes") void this.#leaves(now);
      if (now.phase === "caught") void this.#caught();
    }
    if (now.done && !was.done) void this.#solved(now);
  }
  async #carried() {
    const turn = ++this.#turn;
    this.#led(true);
    await (this.#sea?.carry(0, BRINGS) ?? wait(300));
    if (this.#gone || turn !== this.#turn) return;
    this.#led(false);
    if (this.#sea) this.#sea.look = "heads";
    this.onHand?.(false);
  }
  /** Along our way, for as long as it takes. When she has it, this ends before that. */
  async #leaves(now: State) {
    if (now.round.kind !== "cross") return;
    const way = ways[now.round.from];
    if (way) void this.#sea?.sail(way, now.round.crossing);
  }
  async #caught() {
    const turn = ++this.#turn;
    this.#led(true);
    if (this.#sea) this.#sea.look = "above";
    await (this.#sea?.spin(this.#berth) ?? wait(300));
    if (this.#gone || turn !== this.#turn) return;
    this.#led(false);
    this.onHand?.(false);
    this.#session.back();
  }
  async #solved(now: State) {
    const turn = ++this.#turn;
    const sea = this.#sea;
    void (sea?.cheer() ?? this.#sound.play("right"));
    if (!sea) return;
    if (now.round.kind === "feed" && !this.#hungry) {
      this.#sound.play("bell");
      await sea.home();
    }
    if (this.#gone || turn !== this.#turn) return;
    if (now.round.kind === "cross" && now.round.from === 3) sea.look = "far";
  }
  /** Another round begins: the boat sails to where it starts, or is put there. */
  async #begins(was: State) {
    const now = this.#session.state;
    const sea = this.#sea;
    if (!sea) return;
    const turn = ++this.#turn;
    this.#led(false);
    sea.halt();
    this.onHand?.(false);
    if (now.round.kind === "cross") sea.dial.beats = now.round.beats;
    sea.away = this.#hungry ? 0 : 1;
    const at = this.#berth;
    const near = now.at === was.at + 1;
    if (!near) return this.#stands();
    sea.look = now.round.kind === "feed" ? "heads" : "above";
    if (now.round.kind === "feed") return;
    this.#led(true);
    // From her heads to the whirlpool there is a way of its own.
    const first = now.round.from === 1 && ways[0];
    if (first) {
      sea.look = "behind";
      const whole = await sea.sail(first, 4.2);
      if (this.#gone || turn !== this.#turn) return;
      if (!whole) return this.#led(false);
      sea.look = "above";
    }
    await sea.goTo(at);
    if (!this.#gone && turn === this.#turn) this.#led(false);
  }
}
