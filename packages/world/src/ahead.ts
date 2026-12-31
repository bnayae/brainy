/** The files that one place is made of. They are asked for one by one, when nothing else is on its way. */
export type Files = readonly string[];

/** How long it has to be quiet before anything comes ahead, in milliseconds. */
const QUIET = 2500;
/** Bytes that may wait in memory. A place is smaller than this (budgets.json), so there is always room for one. */
const MOST = 8_000_000;

/** Places that are being built now, and when the last one was ready. */
let building = 0;
let rested = Number.POSITIVE_INFINITY;
/** What came ahead, or is on its way, and nobody has asked for yet. The size is known once it is here. */
const waiting = new Map<string, { file: Promise<ArrayBuffer>; size: number }>();
/** Only the newest wish counts. */
let wish = 0;

/** Says that a place is being built, so that nothing else takes from its speed. Call what comes back when it can be played. */
export function build(): () => void {
  building++;
  let done = false;
  return () => {
    if (done) return;
    done = true;
    building--;
    rested = performance.now();
  };
}

/** Someone who saves data, or whose net is slow, gets only what is needed now. */
function roomy(): boolean {
  // In the Android app the files are already on the phone.
  if ("Capacitor" in window) return true;
  const net = (navigator as { connection?: { saveData?: boolean; effectiveType?: string } }).connection;
  return !net?.saveData && !/2g|3g/.test(net?.effectiveType ?? "");
}
const pause = (ms: number) => new Promise((done) => setTimeout(done, ms));
const idle = () =>
  new Promise<unknown>((done) => {
    if ("requestIdleCallback" in window) requestIdleCallback(done, { timeout: 1000 });
    else setTimeout(done, 50);
  });

/** Waits until no place is being built and it has been quiet for a while. `still` ends the waiting when it says no. */
export async function quiet(still: () => boolean = () => true): Promise<void> {
  while (still()) {
    while (still() && (building > 0 || !(performance.now() - rested > QUIET))) await pause(250);
    await idle();
    if (building === 0) break;
  }
}

/**
 * Brings the place that comes next, quietly, while one plays: first its code, and then its files one at a time. There is
 * one next place. Another call takes the turn of the one before. Nothing is lost when it doesn't come: the place loads
 * as always when one gets there.
 */
export async function ahead(next: () => Promise<Files>): Promise<void> {
  const mine = ++wish;
  /** Waits for its turn. False when another wish took it. */
  const turn = async () => {
    await quiet(() => mine === wish);
    return mine === wish;
  };
  try {
    if (!roomy() || !(await turn())) return;
    const files = await next();
    if (mine !== wish) return;
    for (const url of [...waiting.keys()]) if (!files.includes(url)) waiting.delete(url);
    for (const url of files) {
      if (waiting.has(url)) continue;
      const held = [...waiting.values()].reduce((sum, w) => sum + w.size, 0);
      if (held > MOST || !(await turn())) return;
      const file = fetch(url, { priority: "low" }).then((answer) => {
        if (!answer.ok) throw new Error(`${answer.status} ${url}`);
        return answer.arrayBuffer();
      });
      const entry = { file, size: 0 };
      waiting.set(url, entry);
      try {
        entry.size = (await file).byteLength;
      } catch (e) {
        waiting.delete(url);
        throw e;
      }
    }
  } catch {
    // No net now. What didn't come is loaded when it is needed.
  }
}

/**
 * Brings files now, because someone waits for them. `onShare` tells how much is here, from 0 to 1. What fails isn't lost:
 * the place asks for it once more when it is built.
 */
export async function bring(files: Files, onShare: (share: number) => void): Promise<void> {
  wish++;
  let have = 0;
  onShare(files.length ? 0 : 1);
  await Promise.all(
    files.map(async (url) => {
      const entry = waiting.get(url) ?? {
        file: fetch(url).then((answer) => {
          if (!answer.ok) throw new Error(`${answer.status} ${url}`);
          return answer.arrayBuffer();
        }),
        size: 0,
      };
      waiting.set(url, entry);
      try {
        entry.size = (await entry.file).byteLength;
      } catch {
        waiting.delete(url);
      }
      onShare(++have / files.length);
    }),
  );
}

/** A file that came ahead, or is on its way. Whoever takes it is its only owner. */
export function take(url: string): Promise<ArrayBuffer> | undefined {
  const it = waiting.get(url);
  waiting.delete(url);
  return it?.file;
}
