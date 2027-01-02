import { SMOOTH_MS } from "./meter";
import { type Level, qualities, saveLevel } from "./quality";

/**
 * How many real pixels the world is drawn with, for each pixel of the page. Everything that is painted here has thin lines, and
 * with too few pixels they are gone: a phone with 3 that gets 0.7 shows one dot for every four of its own, and it looks smeared.
 *
 * A device begins with a good picture. It gets a finer one as long as there is time left for it, and a coarser one when it can't
 * keep up, and it always finds its way back. What doesn't get quicker with fewer pixels keeps them: then something else was slow.
 */

/** With so many a place opens on a device that isn't known yet, if the whole picture has no more dots than `DOTS`. */
const FIRST = 2.25;
const DOTS = 3e6;
/** More than that nobody sees on a phone. */
const MOST = 3;
/** More pixels than this are only for whoever has time for them: they never cost a picture that moves smoothly. */
export const PLAIN = 1.6;
/** The fewest, on a device that is too slow for more. Without a graphics chip there may be fewer. */
const LEAST = 1.25;
const NO_CHIP = 0.7;

/** In milliseconds for one picture. So quick it is, and there is time for more pixels: then it should take `FULL` with them. */
const EASY = 20;
const FULL = 22;
/** Slower than this, more pixels than `PLAIN` aren't worth it. That is 40 pictures in a second. */
const WORTH = 25;
/** What a step down aims for. */
const AIM = 27;
/** So many pictures in a row are looked at, and for at least so long. */
const MANY = 45;
const LONG = 900;
/** After a place opened, or the pixels changed, the first moments say nothing: pictures are still on their way to the chip. */
const OPENS = 2500;
const SETTLES = 700;
/** For how long one doesn't try again what was too much, and it gets twice as long each time. */
const AGAIN = 30_000;

const KEY = "brainy.street.pixels";
const HOLD = "brainy.street.hold";
const kept = (key: string) => {
  try {
    return Number(localStorage.getItem(key)) || 0;
  } catch {
    return 0;
  }
};
const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

/** A computer without a graphics chip, such as the one that runs the browser tests, draws everything by itself. */
export function noChip(gl: WebGLRenderingContext | WebGL2RenderingContext): boolean {
  const e = gl.getExtension("WEBGL_debug_renderer_info");
  return /swiftshader|llvmpipe|software|basic render/i.test(
    String(gl.getParameter(e ? e.UNMASKED_RENDERER_WEBGL : gl.RENDERER)),
  );
}

export interface FineOptions {
  level: Level;
  /** Real pixels of the device for each pixel of the page. */
  device: number;
  /** The page, in its own pixels. */
  page: readonly [wide: number, high: number];
  adapt: boolean;
  noChip?: boolean;
  /** Draws less of something else, before pixels are taken from the picture. False when there is nothing left to leave out. */
  spare?(): boolean;
  /** It is too slow even with the fewest pixels. Said once. */
  onSpent?(): unknown;
  /** It opened with less than others get, and has time left over. Said once. */
  onEasy?(): unknown;
}

export class Fine {
  /** Real pixels for each pixel of the page. */
  pixels: number;
  #o: FineOptions;
  readonly #least: number;
  readonly #most: number;
  #times: number[] = [];
  #last = 0;
  /** When the pixels changed the last time, and from when on pictures count. */
  #from = 0;
  /** The pixels before the last change, and how long a picture took with them. */
  #before: { pixels: number; took: number } | null = null;
  /** More than this was too much, until then. */
  #roof = { pixels: Number.POSITIVE_INFINITY, until: 0, times: 0 };
  /** Until then fewer pixels aren't tried: they didn't help. */
  #deaf = 0;
  #spent = false;
  #rich = false;

  constructor(options: FineOptions) {
    this.#o = options;
    const { level, device, page, noChip } = options;
    const plain = qualities[level].pixels;
    this.#most = Math.min(device, noChip ? plain : MOST);
    this.#least = Math.min(device, noChip ? NO_CHIP : level ? LEAST : 1);
    const hold = kept(HOLD);
    if (hold) {
      // For a picture of the game: so many pixels, however long it takes.
      this.pixels = hold;
      this.#o = { ...options, adapt: false };
      return;
    }
    const first = Math.min(FIRST, Math.sqrt(DOTS / Math.max(1, page[0] * page[1])));
    const good = noChip || !level ? plain : Math.max(PLAIN, kept(KEY) || first);
    this.pixels = Math.min(good, this.#most);
  }
  get adapts() {
    return this.#o.adapt;
  }
  set adapt(on: boolean) {
    this.#o = { ...this.#o, adapt: on && !kept(HOLD) };
  }
  /** Nobody looked for a while, or something else took the time. */
  rest() {
    this.#last = 0;
    this.#times = [];
  }
  /** One picture was drawn. True when there are other pixels now, so the picture needs its new size. */
  frame(now: number): boolean {
    const took = now - this.#last;
    const first = !this.#last;
    this.#last = now;
    if (!this.#o.adapt || first || took > 2000) {
      if (!this.#from) this.#from = now + OPENS;
      return false;
    }
    if (now < this.#from) return false;
    this.#times.push(took);
    const all = this.#times;
    const long = all.reduce((a, b) => a + b, 0);
    if (all.length < MANY || long < LONG) return false;
    this.#times = [];
    const slow = all.filter((ms) => ms > SMOOTH_MS).length / all.length;
    const mean = long / all.length;
    const was = this.pixels;
    if (was > PLAIN + 0.01 ? mean > WORTH : slow > 0.25) this.#less(now, mean);
    else {
      this.#before = null;
      if (mean <= EASY && slow < 0.05) this.#more(now, mean);
      if (this.pixels === was && this.#o.level) this.#keep();
      if (
        !this.#o.level &&
        !this.#o.noChip &&
        !this.#rich &&
        mean <= EASY &&
        was >= Math.min(PLAIN, this.#most)
      ) {
        this.#rich = true;
        this.#o.onEasy?.();
      }
    }
    if (this.pixels === was) return false;
    this.#from = now + SETTLES;
    return true;
  }
  #more(now: number, mean: number) {
    if (this.#o.noChip) return;
    const roof = now < this.#roof.until ? this.#roof.pixels : this.#most;
    const next = Math.min(roof, this.#most, this.pixels * Math.min(1.2, Math.sqrt(FULL / mean)));
    if (next > this.pixels * 1.04 || (next === this.#most && next > this.pixels)) this.pixels = next;
  }
  #less(now: number, mean: number) {
    const b = this.#before;
    if (b && mean > b.took * 0.92) {
      // Fewer pixels, and it takes as long: it isn't the pixels. So they come back, and for a while nothing is taken.
      this.pixels = b.pixels;
      this.#before = null;
      this.#deaf = now + AGAIN;
      return;
    }
    if (now < this.#deaf) return;
    if (this.pixels <= PLAIN + 0.01 && this.#o.spare?.()) {
      this.#from = now + SETTLES;
      return;
    }
    if (this.pixels <= this.#least) {
      if (!this.#spent) this.#o.onSpent?.();
      this.#spent = true;
      return;
    }
    this.#before = { pixels: this.pixels, took: mean };
    const times = this.#roof.times + 1;
    this.#roof = { pixels: this.pixels * 0.95, until: now + AGAIN * 2 ** Math.min(4, times - 1), times };
    const next = this.pixels * clamp(Math.sqrt(AIM / mean), 0.7, 0.9);
    // What is only for whoever has time goes first, and then one looks again.
    this.pixels = Math.max(this.#least, this.pixels > PLAIN + 0.01 ? Math.max(PLAIN, next) : next);
  }
  /** The next place opens with what was right here. */
  #keep() {
    try {
      localStorage.setItem(KEY, this.pixels.toFixed(2));
    } catch {
      // Private browsing: it is found again next time.
    }
  }
}

/** The same for the canvas of a place, on this device. When not even the fewest pixels are enough, the next place opens lighter, and there is a way back. */
export const fineOf = (
  canvas: HTMLCanvasElement,
  gl: WebGLRenderingContext | WebGL2RenderingContext,
  o: Pick<FineOptions, "level" | "adapt" | "spare">,
) =>
  new Fine({
    ...o,
    device: devicePixelRatio,
    page: [canvas.clientWidth || innerWidth, canvas.clientHeight || innerHeight],
    noChip: noChip(gl),
    onSpent: () => o.level > 0 && saveLevel((o.level - 1) as Level),
    onEasy: () => saveLevel(1),
  });
