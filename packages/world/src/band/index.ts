import { Color, Group } from "three";
import { type Body, characterById, readBody } from "../characters";
import { Motion } from "../characters/motion";
import type { Paint } from "../characters/paint";
import { PlayDrums } from "../characters/play/drummer";
import { PlayKeys } from "../characters/play/keyed";
import { type Music, pulse, quiet } from "../characters/play/music";
import { PlayStrung } from "../characters/play/strung";
import type { Worn } from "../characters/play/worn";
import { drums, hexagon, keyboard, type Lacquer, lightning, star } from "../instruments";
import { type Playing as Clip, strikes } from "../music";
import { bytes } from "../street/load";
import { Dance } from "./dance";
import { BPM, LAST, SECONDS, song } from "./song";

export { BEATS, BPM, CHORDS, LAST, SECONDS, song } from "./song";

export type Member = "decoder" | "runner" | "surfer" | "android" | "builder";
/** Where one stands: metres, and which way it faces. 0 is towards us. */
export interface Spot {
  x: number;
  y: number;
  z: number;
  facing: number;
}
export type Spots = Record<Member, Spot>;

/** Around the middle of the stage: three in front, the keyboard on the left and the drums behind. */
export const SPOTS: Spots = {
  decoder: { x: 0, y: 0, z: 1.5, facing: 0 },
  runner: { x: -2, y: 0, z: 0.9, facing: 0.22 },
  surfer: { x: 2, y: 0, z: 0.9, facing: -0.22 },
  android: { x: -3.5, y: 0, z: -0.9, facing: 0.5 },
  builder: { x: 0, y: 0.36, z: -2.1, facing: 0 },
};
/** As big as whoever runs in the street. */
const TALL = 1.18;
/** The highest jump, in metres. */
const HIGH = 0.3;
export const MEMBERS: Member[] = ["decoder", "runner", "surfer", "android", "builder"];
const worn = (x: number, y: number, up: number, forward: number, strap: string): Worn => ({
  at: [x, y, 0.2],
  turn: [up, forward, 7],
  strap: new Color(strap),
});

interface Playing {
  name: Member;
  body: Body;
  motion: Motion;
  /** The music as this one feels it, with its own steps. */
  music: Music;
  dispose(): void;
}

/**
 * The five as a band. They wait with their instruments, and `start` plays the short show of the song. The light and the
 * sound of the stage are up to the stage: `beat` and `song` say what is played when.
 */
export class Band {
  readonly group = new Group();
  readonly #all: Playing[] = [];
  readonly #music: Music = quiet();
  #lacquer: Lacquer;
  #calm: () => boolean;
  #time = -1;
  #playing = false;
  #done?: () => void;
  /** What is heard instead of our own song. */
  #clip: Clip | null = null;
  #dance: Dance | null = null;
  readonly #spots: Spots;
  /** Where each of them is now, for a camera that follows. It is slow, and small steps don't move it. */
  readonly at: Spots;
  /** What the drummer does, note by note. */
  readonly #drums = [...song.drums];

  /** Bodies that were read already, by who they are. Someone may be missing. */
  constructor(
    bodies: Partial<Record<Member, Body>>,
    lacquer: Lacquer,
    calm: () => boolean,
    spots: Spots = SPOTS,
  ) {
    this.#lacquer = lacquer;
    this.#calm = calm;
    this.members = Object.keys(bodies) as Member[];
    this.#spots = spots;
    this.at = structuredClone(spots);
    for (const [name, body] of Object.entries(bodies) as [Member, Body][]) {
      const { x, y, z, facing } = spots[name];
      body.group.position.set(x, y, z);
      body.group.rotation.y = facing;
      body.group.scale.setScalar(TALL);
      body.group.updateMatrixWorld(true);
      const motion = new Motion(body, TALL, characterById(name).stance);
      const music = quiet();
      const play = this.#give(name, { body, motion, tall: TALL }, music);
      this.#all.push({ name, body, motion, music, dispose: () => play.dispose() });
      this.group.add(body.group, play.group);
    }
    this.move(0);
  }
  #give(name: Member, who: { body: Body; motion: Motion; tall: number }, m: Music) {
    const l = this.#lacquer;
    switch (name) {
      case "decoder":
        return new PlayStrung(who, lightning(l), worn(-0.055, 0.86, 24, 14, "#6a4a9c"), song.guitar, m, l);
      case "runner":
        return new PlayStrung(who, hexagon(l), worn(-0.03, 0.86, 20, 12, "#a83a4a"), song.rhythm, m, l);
      case "surfer":
        return new PlayStrung(who, star(l), worn(-0.05, 0.8, 28, 12, "#1f8f92"), song.bass, m, l);
      case "android":
        return new PlayKeys(who, keyboard(l), 0.25, song.keys, m);
      case "builder":
        return new PlayDrums(who, drums(l), this.#drums, m, l);
    }
  }

  /** Plays the show from its beginning: with a clip, or our own short song. Ends when the last chord has rung. */
  start(clip: Clip | null = null): Promise<void> {
    this.#done?.();
    this.#clip = clip;
    this.#dance = clip && !this.#calm() ? new Dance(clip.clip, this.#spots, this.#dance?.mark) : null;
    this.#drums.splice(0, this.#drums.length, ...(clip ? strikes(clip.clip) : song.drums));
    this.#playing = true;
    this.#time = -0.35;
    return new Promise((done) => {
      this.#done = done;
    });
  }
  /** Who is here now. */
  readonly members: readonly Member[];
  /** Beats since the first one. Below 0 nobody plays. */
  get beat() {
    return this.#playing ? this.#beat : -1;
  }
  get #beat() {
    return this.#clip ? this.#clip.felt.beat : (this.#time * BPM) / 60;
  }
  /** From 0 to 1, up on every beat: for lights that go with the music. */
  get pulse() {
    const m = this.#music;
    return Math.max(pulse(m.beat, 0.12) * m.much, m.end > 0 ? 1 - 0.4 * m.end : 0);
  }

  move(dt: number) {
    const m = this.#music;
    this.#time += dt;
    m.calm = this.#calm();
    if (this.#clip) return this.#follow(this.#clip, dt);
    m.beat = this.#beat;
    // Afterwards they stay as they are, breathing.
    m.much = this.#playing ? Math.min(1, m.much + dt * 5) : Math.max(0, m.much - dt * 2);
    m.end = this.#playing ? Math.min(1, Math.max(0, (m.beat - LAST) / 1.1)) : Math.max(0, m.end - dt * 0.9);
    const x = (m.beat - (LAST - 0.95)) / 0.95;
    m.air = this.#playing && !m.calm && x > 0 && x < 1 ? HIGH * 4 * x * (1 - x) : 0;
    if (this.#playing && this.#time >= SECONDS) {
      this.#playing = false;
      this.#done?.();
      this.#done = undefined;
    }
    this.#show(dt);
  }
  /** The music decides everything: when the hands move, how strong, and when they jump. */
  #follow(clip: Clip, dt: number) {
    const m = this.#music;
    const { beat, loud, air, end } = clip.felt;
    m.beat = beat;
    if (this.#playing && clip.over) {
      this.#playing = false;
      this.#done?.();
      this.#done = undefined;
    }
    // A quiet part is played softly, and a loud one with the whole body.
    const to = this.#playing && beat > -1 ? 0.3 + 0.7 * loud : 0;
    m.much += (to - m.much) * (1 - Math.exp(-dt * 6));
    m.end = this.#playing ? end : Math.max(0, m.end - dt * 0.9);
    m.air = this.#playing && !m.calm ? HIGH * air : 0;
    this.#show(dt);
  }
  #show(dt: number) {
    const m = this.#music;
    for (const { name, body, motion, music } of this.#all) {
      const step = this.#dance?.at(name, m.beat, m.much);
      Object.assign(music, m, { step });
      const { x, z, facing } = this.#spots[name];
      // The keyboard and the drums stay where they are, and so do those who play them.
      const free = step && name !== "android" && name !== "builder";
      const [to, back, turn] = free ? [step.x, step.z, step.turn] : [0, 0, 0];
      body.group.position.x = x + to;
      body.group.position.z = z + back;
      body.group.rotation.y = facing + (turn * Math.PI) / 180;
      const follow = this.at[name];
      const k = 1 - Math.exp(-dt * 2.2);
      follow.x += (x + to - follow.x) * k;
      follow.z += (z + back - follow.z) * k;
      motion.update(dt, free ? step.speed : 0, 0);
    }
    this.#lacquer.bright = 0.12 + 0.88 * this.pulse;
  }

  dispose() {
    this.#done?.();
    for (const p of this.#all) {
      p.dispose();
      p.body.dispose();
    }
  }
}

/** Reads the files of the band. About two megabytes, so only when a stage needs them. */
export async function loadBand(
  paint: Paint,
  lacquer: Lacquer,
  calm: () => boolean,
  {
    spots = SPOTS,
    members = MEMBERS,
    onBytes = (_: number) => {},
    signal = new AbortController().signal,
  } = {},
): Promise<Band> {
  const all = await Promise.all(
    members.map(async (name) => {
      const file = await bytes(characterById(name).file, onBytes, signal);
      return [name, await readBody(file, paint, characterById("decoder").power.color)] as const;
    }),
  );
  return new Band(Object.fromEntries(all), lacquer, calm, spots);
}
