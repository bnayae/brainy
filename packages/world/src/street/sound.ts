/** The sounds of the street, made on the spot: nothing to download, and nobody else's recordings. */
type Name =
  | "step"
  | "draw"
  | "throw"
  | "hit"
  | "right"
  | "place"
  | "tap"
  | "clang"
  | "thud"
  | "bell"
  | "pour"
  | "wind"
  | "rain"
  | "enter"
  | "leave";
const KEY = "brainy.sound";
/** Whoever goes somewhere hears it once, in seconds: not at the gate, and again when the street behind them closes. */
const ONCE = 6;

export class Sound {
  #ctx?: AudioContext;
  #out?: GainNode;
  /** For going in and out: it rings on for a moment after all the rest has ended. */
  #way?: GainNode;
  #went = Number.NEGATIVE_INFINITY;
  #city?: GainNode;
  #noise?: AudioBuffer;
  #on = localStorage.getItem(KEY) !== "off";
  #hushed = false;

  get on() {
    return this.#on;
  }
  set on(on: boolean) {
    this.#on = on;
    try {
      localStorage.setItem(KEY, on ? "on" : "off");
    } catch {
      // Private browsing: the choice holds until the game is closed.
    }
    this.#level();
  }
  /** While somebody speaks to the game it says nothing, and what was chosen comes back after it. */
  hush(hushed: boolean) {
    this.#hushed = hushed;
    this.#level();
  }
  #level() {
    for (const out of [this.#out, this.#way])
      out?.gain.setTargetAtTime(this.#on && !this.#hushed ? 0.7 : 0, this.#ctx?.currentTime ?? 0, 0.03);
  }

  /** Where another part of the world can play music of its own, or null while there is no sound. */
  get mixer(): { context: AudioContext; out: AudioNode } | null {
    const c = this.#ctx;
    return c && this.#out && this.#on && c.state === "running" ? { context: c, out: this.#out } : null;
  }

  /** Browsers let sound start only after a touch, so this is called from one. */
  wake() {
    if (this.#ctx) {
      if (this.#ctx.state === "suspended") void this.#ctx.resume();
      return;
    }
    if (typeof AudioContext === "undefined") return;
    const c = new AudioContext();
    this.#ctx = c;
    this.#out = new GainNode(c, { gain: this.#on && !this.#hushed ? 0.7 : 0 });
    this.#out.connect(c.destination);
    this.#way = new GainNode(c, { gain: this.#out.gain.value });
    this.#way.connect(c.destination);
    const n = c.createBuffer(1, c.sampleRate * 2, c.sampleRate);
    const d = n.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    this.#noise = n;
    // A soft, far-off city: slow wind, and nothing that asks for attention.
    this.#city = new GainNode(c, { gain: 0 });
    const wind = new AudioBufferSourceNode(c, { buffer: n, loop: true, playbackRate: 0.6 });
    wind
      .connect(new BiquadFilterNode(c, { type: "lowpass", frequency: 420, Q: 0.4 }))
      .connect(this.#city)
      .connect(this.#out);
    wind.start();
  }
  sleep() {
    void this.#ctx?.suspend();
  }
  /**
   * Whoever leaves takes all of it along, in a moment that is too short to hear and long enough not to click. Only the
   * sound of going out is still heard, whichever way one went: through a gate, by the map or from the menu.
   */
  close() {
    this.play("leave");
    const c = this.#ctx;
    this.#ctx = undefined;
    if (!c) return;
    this.#out?.gain.setTargetAtTime(0, c.currentTime, 0.02);
    setTimeout(() => void c.close(), 700);
  }
  /** The city goes quiet for a question, and comes back with the action. */
  quiet(quiet: boolean) {
    if (this.#ctx) this.#city?.gain.setTargetAtTime(quiet ? 0.004 : 0.05, this.#ctx.currentTime, 0.4);
  }

  play(name: Name) {
    const c = this.#ctx;
    if (!c || !this.#out || !this.#on || c.state !== "running") return;
    const t = c.currentTime;
    if (name === "step") this.#puff(t, 0.07, 240 + Math.random() * 160, 0.16, 0.8);
    // Energy: glass that rises while it is drawn, a push of air, and a soft bell with a low body where it lands.
    if (name === "draw")
      for (const [i, f] of [740, 988, 1319].entries()) this.#tone(t + i * 0.2, f, 0.3, 0.07, f * 1.06);
    if (name === "throw") {
      this.#puff(t, 0.42, 500, 0.12, 1.2, 2200);
      this.#tone(t, 240, 0.4, 0.14, 720);
    }
    // Into a street the air rises, as with the energy, and out of it the same air falls, and softer.
    if (name === "enter" || name === "leave") {
      if (t - this.#went < ONCE) return;
      this.#went = t;
      const into = name === "enter";
      const loud = into ? 1 : 0.6;
      this.#puff(t, 0.42, into ? 500 : 2200, 0.12 * loud, 1.2, into ? 2200 : 500, this.#way);
      this.#tone(t, into ? 240 : 720, 0.4, 0.14 * loud, into ? 720 : 240, this.#way);
    }
    if (name === "hit") {
      this.#tone(t, 150, 0.24, 0.42, 80);
      this.#tone(t, 1480, 0.4, 0.07);
      this.#puff(t, 0.12, 2600, 0.09, 0.8);
    }
    // A hammer on metal: good bronze is short and full, soft metal is dull, and too much tin rings on and on.
    if (name === "clang") {
      for (const [f, long, loud] of [
        [612, 0.5, 0.16],
        [1377, 0.35, 0.1],
        [2210, 0.2, 0.06],
      ] as const)
        this.#tone(t, f, long, loud);
      this.#puff(t, 0.05, 3200, 0.14, 0.8);
    }
    if (name === "thud") {
      this.#tone(t, 170, 0.16, 0.4, 95);
      this.#puff(t, 0.07, 700, 0.12, 0.8);
    }
    if (name === "bell")
      for (const [f, long, loud] of [
        [523, 2.6, 0.15],
        [1056, 2.1, 0.1],
        [1571, 1.4, 0.07],
        [2794, 0.9, 0.05],
      ] as const)
        this.#tone(t, f, long, loud);
    if (name === "pour") this.#puff(t, 2.6, 380, 0.09, 0.7, 900);
    // Air that swells and goes by, and drops that fall for a while and thin out.
    if (name === "wind") {
      this.#puff(t, 1.6, 260, 0.1, 0.9, 720);
      this.#puff(t + 1, 2.8, 640, 0.09, 0.9, 240);
    }
    if (name === "rain") {
      this.#puff(t, 7, 3400, 0.05, 0.4, 2100);
      this.#puff(t + 0.8, 5.5, 1500, 0.04, 0.5, 1100);
    }
    if (name === "tap") this.#tone(t, 520, 0.05, 0.12);
    if (name === "place") {
      this.#tone(t, 660, 0.09, 0.2);
      this.#puff(t, 0.03, 2400, 0.12, 1);
    }
    if (name === "right")
      for (const [i, f] of [523, 659, 784, 1047].entries()) this.#tone(t + i * 0.085, f, 0.34, 0.17);
  }
  #envelope(t: number, long: number, loud: number, out = this.#out) {
    const g = new GainNode(this.#ctx as AudioContext, { gain: 0 });
    g.gain.setValueAtTime(0, t);
    g.gain.linearRampToValueAtTime(loud, t + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0008, t + long);
    g.connect(out as GainNode);
    return g;
  }
  #tone(t: number, f: number, long: number, loud: number, to = f, out = this.#out) {
    const o = new OscillatorNode(this.#ctx as AudioContext, { type: "triangle", frequency: f });
    o.frequency.setValueAtTime(f, t);
    o.frequency.exponentialRampToValueAtTime(to, t + long);
    o.connect(this.#envelope(t, long, loud, out));
    o.start(t);
    o.stop(t + long + 0.02);
  }
  #puff(t: number, long: number, f: number, loud: number, q: number, to = f, out = this.#out) {
    const c = this.#ctx as AudioContext;
    const s = new AudioBufferSourceNode(c, { buffer: this.#noise ?? null });
    const b = new BiquadFilterNode(c, { type: "bandpass", frequency: f, Q: q });
    b.frequency.setValueAtTime(f, t);
    b.frequency.exponentialRampToValueAtTime(to, t + long);
    s.connect(b).connect(this.#envelope(t, long, loud * 2.4, out));
    s.start(t, Math.random());
    s.stop(t + long + 0.02);
  }
}
