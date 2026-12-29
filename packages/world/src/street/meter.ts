/** What a run on a real phone showed. Written in numbers a person can copy and send. */
export interface Reading {
  frames: number;
  seconds: number;
  /** Pictures a second, on average. */
  fps: number;
  /** Share of the frames that came at 30 a second or faster, 0 to 100. */
  smooth: number;
  /** Share of the frames slower than 20 a second. Google Play calls a game slow when this passes 25. */
  slow: number;
  /** The longest wait for one frame, in milliseconds. */
  worst: number;
}

/** 34 ms and not 33.3: a 90 Hz screen shows a 30-a-second frame after exactly three beats, give or take. */
export const SMOOTH_MS = 34.5;
export const SLOW_MS = 50;
/** What the spec asks for: at least 30 pictures a second in 95 percent of the frames. */
export const GOOD_SMOOTH = 95;

export function read(times: number[]): Reading {
  const total = times.reduce((a, b) => a + b, 0);
  const share = (test: (ms: number) => boolean) =>
    times.length ? Math.round((1000 * times.filter(test).length) / times.length) / 10 : 0;
  return {
    frames: times.length,
    seconds: Math.round(total / 100) / 10,
    fps: total ? Math.round((10_000 * times.length) / total) / 10 : 0,
    smooth: share((ms) => ms <= SMOOTH_MS),
    slow: share((ms) => ms > SLOW_MS),
    worst: Math.round(Math.max(0, ...times)),
  };
}

/** Collects the time between frames. A pause, such as leaving the app, isn't a slow frame. */
export class Meter {
  times: number[] = [];
  #last = 0;
  frame(now: number) {
    const ms = now - this.#last;
    if (this.#last && ms < 2000) this.times.push(ms);
    this.#last = now;
  }
  rest() {
    this.#last = 0;
  }
  reset() {
    this.times = [];
    this.#last = 0;
  }
}

/** Lowers the detail when the phone can't keep up: true when over a quarter of the last frames were slow. */
export function struggles(times: number[], window = 90): boolean {
  if (times.length < window) return false;
  const last = times.slice(-window);
  return last.filter((ms) => ms > SMOOTH_MS).length > window / 4;
}
