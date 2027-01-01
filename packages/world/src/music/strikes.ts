import type { Strike } from "../characters/play/drummer";
import type { Hit } from "../instruments";
import { type Clip, read } from "./clip";
import { RATE } from "./listen";

/** What the drummer does over a clip: a plain rock beat, harder where it is loud, and a run over the drums into the strong hits. */
export function strikes(clip: Clip): Strike[] {
  const out: Strike[] = [];
  const hit = (beat: number, what: Hit, by: Strike["by"], much: number) => out.push({ beat, what, by, much });
  const big = new Set(clip.hits.map(([at]) => clip.beats.findIndex((b) => Math.abs(b - at) < 0.02)));
  // Not into each of them, or there would be nothing but runs.
  const runs = new Set([...big].filter((_, i) => i % 2));
  clip.beats.forEach((at, i) => {
    const much = 0.45 + 0.55 * read(clip.loud, at * RATE);
    const run = runs.has(i + 1);
    if (i % 2 === 0) hit(i, "kick", "foot", much);
    if (big.has(i)) {
      if (i % 2) hit(i, "kick", "foot", 1);
      hit(i, "crash", "Right", 1);
      hit(i, "ride", "Left", 0.9);
    } else if (run)
      (["snare", "tomR", "tomL", "floor"] as const).forEach((what, k) => {
        hit(i + k / 4, what, k % 2 ? "Left" : "Right", 0.7 + k * 0.08);
      });
    else {
      hit(i, much > 0.75 ? "ride" : "hat", "Left", 0.9 * much);
      if (i % 2) hit(i, "snare", "Right", much);
    }
    if (!run && i + 1 < clip.beats.length) hit(i + 0.5, much > 0.75 ? "ride" : "hat", "Left", 0.55 * much);
  });
  return out.sort((a, b) => a.beat - b.beat);
}
