// @vitest-environment node
import { beforeEach, expect, test, vi } from "vitest";
import { homeOf, intoGames, places, secrets, waysFrom } from "../town/places";
import { Sound } from "./sound";

/** What was heard: where each note begins and ends, in Hz, how loud it gets, and where it comes out. */
interface Heard {
  from: number;
  to: number;
  loud: number;
  out: unknown;
}
let heard: Heard[] = [];
const time = { now: 0 };
class Param {
  value: number;
  ramps: number[] = [];
  constructor(value = 0) {
    this.value = value;
  }
  setValueAtTime(v: number) {
    this.value = v;
  }
  linearRampToValueAtTime(v: number) {
    this.ramps.push(v);
  }
  exponentialRampToValueAtTime(v: number) {
    this.ramps.push(v);
  }
  setTargetAtTime(v: number) {
    this.value = v;
  }
}
class Part {
  to: unknown;
  gain: Param;
  frequency: Param;
  constructor(_: unknown, o: { gain?: number; frequency?: number } = {}) {
    this.gain = new Param(o.gain);
    this.frequency = new Param(o.frequency);
  }
  connect(to: unknown) {
    this.to = to;
    return to;
  }
  start() {}
  stop() {}
}
class Tone extends Part {
  override start() {
    const { gain, to } = this.to as Part;
    heard.push({
      from: this.frequency.value,
      to: this.frequency.ramps[0] ?? 0,
      loud: gain.ramps[0] ?? 0,
      out: to,
    });
  }
}
const closed = vi.fn();
class Context {
  state = "running";
  sampleRate = 8;
  destination = "the phone";
  get currentTime() {
    return time.now;
  }
  createBuffer = () => ({ getChannelData: () => new Float32Array(16) });
  close = closed;
}
const begin = () => {
  const sound = new Sound();
  sound.wake();
  return sound;
};

beforeEach(() => {
  heard = [];
  time.now = 10;
  closed.mockClear();
  const kept = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: (k: string) => kept.get(k) ?? null,
    setItem: (k: string, v: string) => void kept.set(k, v),
  });
  vi.stubGlobal("AudioContext", Context);
  vi.stubGlobal("GainNode", Part);
  vi.stubGlobal("BiquadFilterNode", Part);
  vi.stubGlobal("AudioBufferSourceNode", Part);
  vi.stubGlobal("OscillatorNode", Tone);
  vi.useFakeTimers();
});

test("out of a street sounds as the way in does, the other way round and softer", () => {
  begin().play("enter");
  begin().play("leave");
  const [into, out] = heard as [Heard, Heard];
  expect([out.from, out.to]).toEqual([into.to, into.from]);
  expect(into.to).toBeGreaterThan(into.from);
  expect(out.loud).toBeLessThan(into.loud);
});
test("whoever goes through a gate hears it once, also when the street behind them closes", () => {
  for (const name of ["enter", "leave"] as const) {
    heard = [];
    const sound = begin();
    sound.play(name);
    time.now += 2.5;
    sound.play("leave");
    sound.close();
    expect(heard).toHaveLength(1);
  }
});
test("whoever goes by the map or the menu hears it too, and all the rest is quiet at once", () => {
  const sound = begin();
  sound.close();
  expect(heard).toHaveLength(1);
  const { out } = heard[0] as Heard;
  // It has a way out of its own, which stays open.
  expect((out as Part).gain.value).toBe(0.7);
  expect(closed).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1000);
  expect(closed).toHaveBeenCalledOnce();
});
test("whoever turned the sound off hears nothing on the way out either", () => {
  const sound = begin();
  sound.on = false;
  sound.play("leave");
  sound.close();
  expect(heard).toHaveLength(0);
});
test("every place and every game has one that it belongs to, and its gate leads there", () => {
  expect(homeOf("square")).toBeUndefined();
  for (const { id } of [...places, ...secrets])
    if (id !== "square") expect(waysFrom(id), id).toContain(homeOf(id));
  for (const id of Object.keys(intoGames)) expect(waysFrom(homeOf(id) as string), id).toContain(id);
});
