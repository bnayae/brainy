import type { Arm, Bent, P } from "./form";

/** How a large bird rides on rising air: where it goes round, how long once round takes, and how it holds its wings. */
export interface Ride {
  /** Half of how wide its rounds are, and how far they go away from us next to that. */
  wide: number;
  deep: number;
  /** Seconds for one round. */
  round: number;
  /** How far it leans into the turn, in radians. */
  leans: number;
  /** Seconds between one group of wingbeats and the next, how many there are, and how long each takes. */
  rests: number;
  beats: number;
  beat: number;
  /** How it holds its wings while it glides: how far up they go at the shoulder, and then at elbow and wrist. */
  rise: readonly [shoulder: number, elbow: number, wrist: number];
  /** How deep it beats them, and how far the air bends its long feathers up. */
  deepens: number;
  curl: number;
}
const TAU = Math.PI * 2;
const ease = (a: number, b: number, x: number) => {
  const k = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return k * k * (3 - 2 * k);
};
/** Something that never comes back in the same way: a few slow waves that don't fit each other. From -1 to 1. */
const air = (t: number, seed: number) =>
  (Math.sin(t * 0.73 + seed) +
    Math.sin(t * 1.17 + seed * 2.3) * 0.6 +
    Math.sin(t * 1.91 + seed * 4.1) * 0.35) /
  1.95;

/** Where it is at that time: a round that gets wider and narrower, and that rises and sinks a little. */
export function placeAt(r: Ride, t: number): P {
  // It flies as fast all the way, so a wider round takes longer. Here that is so small that nobody sees it.
  const a = (t / r.round) * TAU;
  const far = r.wide * (1 + 0.13 * Math.sin(t * 0.171 + 1));
  return [
    Math.cos(a) * far + 0.16 * r.wide * Math.sin(t * 0.109),
    r.wide * (0.085 * Math.sin(t * 0.27 + 0.5) + 0.05 * Math.sin(t * 0.61)),
    Math.sin(a) * far * (r.deep / r.wide),
  ];
}
export interface Flight {
  at: P;
  /** To where it goes, as long as 1. */
  way: P;
  /** How far it leans over to its right, and lifts its front, in radians. */
  roll: number;
  pitch: number;
  bent: Bent;
}
/** How far through a wingbeat it is, in whole beats, and how much of it there is: 0 while it only soars. */
function beatAt(r: Ride, t: number): { phase: number; much: number } {
  const long = r.beats * r.beat;
  const u = (((t + 2) % r.rests) + r.rests) % r.rests;
  if (u >= long) return { phase: 0, much: 0 };
  return { phase: u / r.beat, much: ease(0, r.beat * 0.45, u) * (1 - ease(long - r.beat * 0.55, long, u)) };
}
/**
 * One wing at that time. Down it is stretched out and its long feathers bend up under the load. Up it comes with the wrist
 * first and the hand hanging behind, drawn in a little. Elbow and wrist always come after the shoulder.
 */
function armAt(r: Ride, t: number, side: number, turn: number): Arm {
  const { phase, much } = beatAt(r, t);
  const wave = (late: number) => Math.cos((phase - late) * TAU);
  /** From 0, it goes down, to 1, it comes up. */
  const rises = 0.5 - 0.5 * Math.sin((phase + 0.25) * TAU + Math.PI / 2);
  const down = Math.max(0, Math.sin(phase * TAU));
  const gust = air(t * 1.3, side * 2 + 3);
  const soft = 1 - much;
  return {
    shoulder:
      r.rise[0] + soft * 0.018 * gust + much * (0.1 + 0.52 * r.deepens * wave(0)) + turn * side * 0.03,
    elbow: r.rise[1] + soft * 0.014 * air(t * 1.1, side + 7) + much * 0.3 * r.deepens * wave(0.11),
    wrist: r.rise[2] + soft * 0.055 * air(t * 1.6, side * 3 + 1) + much * 0.42 * r.deepens * wave(0.2),
    fold:
      0.03 +
      soft * 0.02 * (1 + air(t * 0.8, side + 11)) +
      much * 0.46 * rises * Math.max(0, -Math.sin(phase * TAU)),
    spread: 0.92 - much * 0.45 * Math.max(0, -Math.sin(phase * TAU)) + soft * 0.06 * air(t * 0.9, side + 5),
    curl:
      0.56 +
      soft * 0.17 * (0.4 + r.curl) * air(t * 2.3, side * 5) +
      much * (0.5 * down - 0.5 * Math.max(0, -Math.sin(phase * TAU))),
    // The wing on the outside of the turn is turned a little, and that is what keeps it leaning.
    twist: 0.02 + much * 0.2 * Math.sin(phase * TAU) + side * 0.05 * turn + soft * 0.03 * gust,
  };
}
/** Everything about it at that time. Nothing is remembered, so that it is the same however often it is drawn. */
export function flightAt(r: Ride, t: number): Flight {
  const at = placeAt(r, t);
  const [a, b] = [placeAt(r, t - 0.02), placeAt(r, t + 0.02)];
  const go: P = [b[0] - a[0], b[1] - a[1], b[2] - a[2]];
  const long = Math.hypot(...go) || 1;
  const { phase, much } = beatAt(r, t);
  const wobble = air(t * 0.8, 2);
  const steers = air(t * 0.85 + 0.8, 2);
  const roll = r.leans * (1 + 0.2 * air(t * 0.37, 9)) + 0.07 * wobble;
  // It looks around: mostly down into the land, and now and then to one side.
  const looks = ease(0.25, 0.75, air(t * 0.55, 4)) - ease(0.3, 0.8, -air(t * 0.48, 6));
  return {
    at: [at[0], at[1] + much * 0.035 * r.wide * Math.sin((phase - 0.1) * TAU), at[2]],
    way: [go[0] / long, go[1] / long, go[2] / long],
    roll,
    pitch: 0.05 + 0.035 * air(t * 0.9, 1) + much * 0.05 * Math.cos(phase * TAU),
    bent: {
      left: armAt(r, t, -1, 1),
      right: armAt(r, t, 1, 1),
      tail: {
        // It opens when it steers, and more when it slows down.
        spread: 0.34 + 0.34 * Math.abs(steers) + 0.2 * ease(0.1, 0.9, air(t * 0.45, 5)) + 0.15 * much,
        roll: 0.55 * steers - 0.12,
        pitch: 0.05 + 0.1 * air(t * 0.7, 7) + much * 0.08 * Math.sin(phase * TAU),
      },
      head: { yaw: 0.62 * looks - 0.55 * roll * 0.4, pitch: 0.16 + 0.12 * air(t * 0.5, 8) },
    },
  };
}
