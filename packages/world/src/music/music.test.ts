// @vitest-environment node
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { expect, test } from "vitest";
import { Bag } from "./bag";
import { type Clip, pack, read } from "./clip";
import { cuts, FADE, mean } from "./cut";
import { beatAt, feel } from "./feel";
import { hitsOf } from "./hits";
import { listen, RATE } from "./listen";
import { strikes } from "./strikes";

const rate = 11_025;
/** A piece made on the spot: a drum on each beat, a snare on every second one, a bass, and as loud as `much` says. */
function piece(seconds: number, bpm: number, much: (t: number) => number = () => 1, first = 0.2) {
  const out = new Float32Array(Math.round(seconds * rate));
  let seed = 7;
  const noise = () => {
    seed = (seed * 16_807) % 2_147_483_647;
    return seed / 1_073_741_823.5 - 1;
  };
  const beat = 60 / bpm;
  for (let i = 0; i < out.length; i++) {
    const t = i / rate;
    const b = (t - first) / beat;
    const s = (b - Math.floor(b)) * beat;
    const half = (2 * b - Math.floor(2 * b)) * (beat / 2);
    let x = 0.1 * Math.sin(2 * Math.PI * 82 * t) + 0.05 * Math.sin(2 * Math.PI * 330 * t) + 0.01 * noise();
    if (b >= 0) {
      x += 0.7 * Math.exp(-s * 18) * Math.sin(2 * Math.PI * 62 * s);
      if (Math.floor(b) % 2) x += 0.35 * Math.exp(-s * 22) * noise();
      x += 0.08 * Math.exp(-half * 60) * noise();
    }
    out[i] = x * much(t);
  }
  return out;
}
const clipOf = (samples: Float32Array): Clip => {
  const h = listen(samples, rate);
  return {
    id: "test",
    credit: { title: "Test", by: "Us", license: "CC0 1.0", source: "https://example.com" },
    seconds: h.seconds,
    loud: pack(h.loud),
    low: pack(h.low),
    beats: h.beats,
    hits: hitsOf(h),
  };
};

test.each([92, 120, 127, 144, 155, 172])(
  "the beats of a piece of %i a minute are found where they are",
  (bpm) => {
    const { beats } = listen(piece(24, bpm), rate);
    const step = 60 / bpm;
    const inside = beats.filter((t) => t > 1 && t < 23);
    expect(Math.abs(inside.length - 22 / step)).toBeLessThanOrEqual(2);
    for (const t of inside) {
      const off = (t - 0.2) / step;
      expect(Math.abs(off - Math.round(off)) * step).toBeLessThan(0.045);
    }
  },
);

test("silence has no beats, and nothing breaks", () => {
  const h = listen(new Float32Array(rate * 5), rate);
  expect(h.beats).toEqual([]);
  expect(cuts(h)).toEqual([{ from: 0, to: 5, fade: FADE.short }]);
  expect(cuts(listen(new Float32Array(rate * 50), rate))).toEqual([]);
});

test("the clips are the lively parts, up to 30 seconds, and end where the music goes quiet", () => {
  // Quiet at first, and between two loud parts of 26 seconds.
  const much = (t: number) => (t > 20 && t < 46 ? 1 : t > 56 && t < 82 ? 0.9 : 0.12);
  const heard = listen(piece(95, 130, much), rate);
  const all = cuts(heard);
  expect(all).toHaveLength(2);
  for (const [i, { from, to, fade }] of all.entries()) {
    expect(to - from).toBeLessThanOrEqual(30);
    expect(to - from).toBeGreaterThanOrEqual(18);
    expect(fade).toBe(FADE.short);
    expect(Math.abs(to - ([46, 82][i] as number))).toBeLessThan(2);
    expect(mean(heard, from, to)).toBeGreaterThan(0.3);
  }
});

test("where the music doesn't stop, the clip goes away slowly", () => {
  const all = cuts(listen(piece(100, 140), rate), { count: 3 });
  expect(all).toHaveLength(3);
  for (const [i, c] of all.entries()) {
    expect(c.fade).toBe(FADE.long);
    // As long as can be, or until the piece is over.
    expect(c.to - c.from).toBeCloseTo(Math.min(30, 100 - c.from), 0);
    expect(c.from).toBeGreaterThanOrEqual(all[i - 1]?.to ?? 0);
  }
});

test("numbers are kept in one letter each, and read back between them", () => {
  const packed = pack([0, 1, 0.5]);
  expect(packed).toHaveLength(3);
  expect(read(packed, 0.5)).toBeCloseTo(0.5);
  expect(read(packed, 2)).toBeCloseTo(0.5, 1);
  expect([read(packed, -1), read(packed, 9)]).toEqual([0, 0]);
});

test("the band feels more where the music is loud, and lands from a jump on a strong hit", () => {
  const clip = clipOf(piece(28, 128, (t) => (t > 10 && t < 20 ? 1 : 0.25)));
  const [quiet, loud] = [feel(clip, 5), feel(clip, 15)];
  expect(loud.loud).toBeGreaterThan(2 * quiet.loud);
  expect(clip.hits.length).toBeGreaterThan(2);
  // They jump when the music breaks out.
  expect(clip.hits.some(([at]) => at > 9.5 && at < 11)).toBe(true);
  for (const [at, much] of clip.hits) {
    expect(feel(clip, at - 0.23).air).toBeGreaterThan(0.8 * much);
    expect(feel(clip, at + 0.001).air).toBe(0);
    expect(feel(clip, at + 0.02).since).toBeCloseTo(0.02);
  }
  // Before it and after it there is nothing.
  for (const t of [-0.2, clip.seconds, clip.seconds + 5]) {
    const f = feel(clip, t);
    expect([f.loud, f.hit, f.air]).toEqual([0, 0, 0]);
  }
  expect(feel(clip, clip.seconds).end).toBe(1);
});

test("the beat never goes back, also between and outside of the beats", () => {
  const beats = [0.1, 0.6, 1.15, 1.6];
  expect(beatAt(beats, 0.6)).toBeCloseTo(1);
  expect(beatAt(beats, 0.35)).toBeCloseTo(0.5);
  let was = Number.NEGATIVE_INFINITY;
  for (let t = -1; t < 3; t += 0.01) {
    const b = beatAt(beats, t);
    expect(b).toBeGreaterThan(was);
    was = b;
  }
});

test("the drummer's hands are never asked for two things at once", () => {
  const clip = clipOf(piece(26, 150));
  const all = strikes(clip);
  expect(all.length).toBeGreaterThan(clip.beats.length * 2);
  for (const by of ["Left", "Right", "foot"] as const) {
    const mine = all.filter((s) => s.by === by).map((s) => s.beat);
    expect(new Set(mine).size).toBe(mine.length);
  }
});

test("another clip each time: all of them once before any comes again, and never twice in a row", () => {
  const ids = ["a", "b", "c", "d", "e"];
  for (let k = 0; k < 60; k++) {
    const bag = new Bag(ids, "c");
    const got = Array.from({ length: 25 }, () => bag.next());
    expect(got[0]).not.toBe("c");
    for (let i = 0; i < 25; i += 5) expect(new Set(got.slice(i, i + 5)).size).toBe(5);
    got.forEach((id, i) => {
      if (i) expect(id).not.toBe(got[i - 1]);
    });
  }
  expect(new Bag([]).next()).toBeNull();
  const one = new Bag(["a"], "a");
  expect([one.next(), one.next()]).toEqual(["a", "a"]);
});

const folder = "packages/world/assets/music";
test("every clip in the app is light, whole, and says who made it and what allows it", () => {
  const names = existsSync(folder) ? readdirSync(folder) : [];
  const ids = names.filter((n) => n.endsWith(".mp3")).map((n) => n.slice(0, -4));
  expect(names.filter((n) => n.endsWith(".json")).map((n) => n.slice(0, -5))).toEqual(ids);
  for (const id of ids) {
    expect(statSync(`${folder}/${id}.mp3`).size, id).toBeLessThan(450_000);
    const text = readFileSync(`${folder}/${id}.json`, "utf8");
    expect(text.length, id).toBeLessThan(6_000);
    const clip = JSON.parse(text) as Clip;
    expect(clip.id).toBe(id);
    expect(clip.seconds, id).toBeLessThan(30.2);
    // The seconds are rounded in the file, so the last number may be there or not.
    expect(Math.abs(clip.loud.length - clip.seconds * RATE), id).toBeLessThanOrEqual(1.01);
    expect(["CC0 1.0", "CC BY 4.0", "CC BY 3.0", "Public domain"], id).toContain(clip.credit.license);
    for (const say of [clip.credit.title, clip.credit.by]) expect(say.trim(), id).not.toBe("");
    expect(clip.credit.source, id).toMatch(/^https:\/\//);
  }
});
