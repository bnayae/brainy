import type { Page } from "@playwright/test";

/** What is on the graphics chip and what one picture of the game costs, counted at the door of WebGL itself. */
export interface Seen {
  /** Milliseconds from opening the address until one can play. */
  ready: number;
  /** For one picture, the middle one of those that were counted. */
  calls: number;
  triangles: number;
  /** Milliseconds of the main thread for one picture: the middle one, and the slowest of twenty. */
  work: number;
  slowWork: number;
  /** Megabytes. Pictures and shapes on the graphics chip, and what JavaScript holds. */
  textures: number;
  shapes: number;
  heap: number;
  /** Shader programs that were built since the last look. After the game is open, each one is a possible stop. */
  built: number;
  /** Places to draw in that are still alive. */
  screens: number;
}
type Probe = { look(): Omit<Seen, "heap">; built(): number; held(): number };

/** Runs in the page before anything else. It only counts, and changes nothing that is drawn. */
function count() {
  const mb = (n: number) => Math.round(n / 1e5) / 10;
  const chips: { textures: Map<object, number>; shapes: Map<object, number>; gl: object | null }[] = [];
  let [calls, triangles, built, ready] = [0, 0, 0, 0];
  let frames: { calls: number; triangles: number; work: number }[] = [];

  // One frame is everything that is called back for one picture. A computer without a graphics chip draws slowly, and the
  // game would answer with less detail. So it is told that every picture came in time, and what is counted is always the
  // same street.
  const raf = window.requestAnimationFrame.bind(window);
  let [told, last] = [0, 0];
  window.requestAnimationFrame = (f) =>
    raf((t) => {
      if (t !== last) told = last ? told + Math.min(33, t - last) : t;
      last = t;
      const [c, n, from] = [calls, triangles, performance.now()];
      f(told);
      if (calls > c)
        frames.push({ calls: calls - c, triangles: triangles - n, work: performance.now() - from });
    });

  const get = HTMLCanvasElement.prototype.getContext as (this: HTMLCanvasElement, ...a: unknown[]) => unknown;
  HTMLCanvasElement.prototype.getContext = function (this: HTMLCanvasElement, ...a: unknown[]) {
    const gl = get.apply(this, a) as WebGL2RenderingContext | null;
    if (gl && String(a[0]).startsWith("webgl") && !("counted" in gl)) watch(gl);
    return gl;
  } as typeof HTMLCanvasElement.prototype.getContext;

  function watch(gl: WebGL2RenderingContext) {
    // It is kept until it says that it was let go. A canvas that was thrown away at once may be cleaned up before it says so,
    // and then it would be counted as one that is still held.
    const chip: (typeof chips)[number] = { textures: new Map(), shapes: new Map(), gl };
    chips.push(chip);
    Object.defineProperty(gl, "counted", { value: true });
    gl.canvas.addEventListener("webglcontextlost", () => {
      chip.gl = null;
    });
    // biome-ignore lint/suspicious/noExplicitAny: every function of the chip has its own arguments.
    const after = (name: keyof WebGL2RenderingContext, then: (a: any[]) => void) => {
      const real = gl[name] as (...a: unknown[]) => unknown;
      (gl as unknown as Record<string, unknown>)[name as string] = (...a: unknown[]) => {
        const out = real.apply(gl, a);
        then(a);
        return out;
      };
    };
    const drew = (mode: number, n: number, times = 1) => {
      calls++;
      if (mode === gl.TRIANGLES) triangles += (n / 3) * times;
    };
    after("drawElements", ([mode, n]) => drew(mode, n));
    after("drawArrays", ([mode, , n]) => drew(mode, n));
    after("drawElementsInstanced", ([mode, n, , , times]) => drew(mode, n, times));
    after("drawArraysInstanced", ([mode, , n, times]) => drew(mode, n, times));
    after("linkProgram", () => built++);

    let unit = 0;
    const bound = new Map<string, object | null>();
    after("activeTexture", ([u]) => {
      unit = u;
    });
    after("bindTexture", ([target, t]) => bound.set(`${unit} ${target}`, t));
    /** Bytes of a dot. Half floats and shadow maps are the only ones that aren't bytes here. */
    const dot = (format: number) =>
      ({ [gl.RGBA16F]: 8, [gl.R8]: 1, [gl.RED]: 1, [gl.RG8]: 2, [gl.RGBA32F]: 16, [gl.R32F]: 4 })[format] ??
      4;
    after("texStorage2D", ([target, levels, format, w, h]) => {
      const t = bound.get(`${unit} ${target}`);
      if (t) chip.textures.set(t, w * h * dot(format) * (levels > 1 ? 4 / 3 : 1));
    });
    after("texImage2D", (a) => {
      const [target, level, format] = a;
      const t = bound.get(`${unit} ${target}`);
      const [w, h] = a.length > 6 ? [a[3], a[4]] : [a[5]?.width ?? 0, a[5]?.height ?? 0];
      if (t && !level) chip.textures.set(t, w * h * dot(format));
    });
    after("deleteTexture", ([t]) => chip.textures.delete(t));
    const buffers = new Map<number, object | null>();
    after("bindBuffer", ([target, b]) => buffers.set(target, b));
    after("bufferData", ([target, data]) => {
      const b = buffers.get(target);
      if (b) chip.shapes.set(b, typeof data === "number" ? data : (data?.byteLength ?? 0));
    });
    after("deleteBuffer", ([b]) => chip.shapes.delete(b));
  }

  /** One can play: the 3D is there, and nothing says that it is still being built. */
  const wait = setInterval(() => {
    if (!frames.length || document.querySelector(".b-loading")) return;
    ready = performance.now();
    clearInterval(wait);
  }, 20);

  const middle = (all: number[], share = 0.5) =>
    all.sort((a, b) => a - b)[Math.floor(all.length * share)] ?? 0;
  const sum = (m: Map<object, number>) => [...m.values()].reduce((a, b) => a + b, 0);
  const probe: Probe = {
    built: () => built,
    held: () => mb(chips.filter((c) => c.gl).reduce((n, c) => n + sum(c.textures), 0)),
    look() {
      const alive = chips.filter((c) => c.gl);
      const was = frames;
      frames = [];
      const links = built;
      built = 0;
      return {
        ready: Math.round(ready),
        calls: middle(was.map((f) => f.calls)),
        triangles: Math.round(middle(was.map((f) => f.triangles))),
        work: Math.round(middle(was.map((f) => f.work)) * 10) / 10,
        slowWork:
          Math.round(
            middle(
              was.map((f) => f.work),
              0.95,
            ) * 10,
          ) / 10,
        textures: mb(alive.reduce((n, c) => n + sum(c.textures), 0)),
        shapes: mb(alive.reduce((n, c) => n + sum(c.shapes), 0)),
        built: links,
        screens: alive.length,
      };
    },
  };
  (window as unknown as { probe: Probe }).probe = probe;
}

export const probe = (page: Page) => page.addInitScript(count);
/**
 * Until programs were built once more, and then no more of them for a while: whatever comes quietly has come. They come
 * in two parts, first the thing itself and then what is drawn ahead, with 4 to 5 quiet seconds between them on a slow
 * computer. So a short silence isn't the end.
 */
export async function settled(page: Page) {
  let [was, since] = [0, Date.now()];
  // They may all have come before one looked.
  while (Date.now() - since < (was ? 10_000 : 20_000)) {
    await page.waitForTimeout(250);
    const now = await page.evaluate(() => (window as unknown as { probe: Probe }).probe.built());
    if (now !== was) [was, since] = [now, Date.now()];
  }
}
/**
 * Until no more pictures came to the graphics chip for a while. What is seen through the gates comes after one can walk,
 * and on a slow computer that is seconds later: who looks before it came sees less memory than the place really takes.
 */
export async function filled(page: Page) {
  let [was, since] = [-1, Date.now()];
  const end = Date.now() + 60_000;
  while (Date.now() - since < 6000 && Date.now() < end) {
    await page.waitForTimeout(250);
    const now = await page.evaluate(() => (window as unknown as { probe: Probe }).probe.held());
    if (now !== was) [was, since] = [now, Date.now()];
  }
}
/** What was seen since the last look. */
export async function look(page: Page): Promise<Seen> {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("HeapProfiler.collectGarbage");
  const { usedSize } = await cdp.send("Runtime.getHeapUsage");
  await cdp.detach();
  const seen = await page.evaluate(() => (window as unknown as { probe: Probe }).probe.look());
  return { ...seen, heap: Math.round(usedSize / 1e5) / 10 };
}
