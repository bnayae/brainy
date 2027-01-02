import { today } from "../count/count";
import { keeper } from "../keep";
import { dropOld, oldOf } from "./old";
import { ladders, taughtBy } from "./rules";
import all from "./skills.json" with { type: "json" };

/** What is kept of one skill: how many tasks of it one solved alone, whether it began with a hint, and when it was lit. */
interface Kept {
  n: number;
  /** Somebody asked for help on the way to it. */
  h?: true;
  /** The day it was lit, in days since 1970. 0: before there were lanterns, so nobody knows when. */
  d?: number;
}
type All = Record<string, Kept>;
/** One thing that was understood. */
export interface Lit {
  skill: string;
  /** Null: before there were lanterns. */
  day: number | null;
  hinted: boolean;
}
/** So many different tasks that one solved alone mean that it is understood. */
const ENOUGH = 2;
const needs = new Map(all.map((s) => [s.id, s.needs as readonly string[]]));

const store = keeper("path");
const isKept = (v: unknown): v is Kept => typeof v === "object" && !!v && Number.isInteger((v as Kept).n);
function read(): All {
  const kept = store.read();
  if (typeof kept === "object" && kept)
    return Object.fromEntries(Object.entries(kept).filter((e): e is [string, Kept] => isKept(e[1])));
  // The first time: whoever played before there were lanterns has theirs, without a day.
  const old = Object.fromEntries(before().map((s) => [s, { n: ENOUGH, d: 0 }]));
  store.write(old);
  dropOld();
  return old;
}

/** What was understood in the streets before there were lanterns: whoever stands above a level has what is behind it. */
function before(): string[] {
  const memories = new Map<string, unknown>();
  return ladders.flatMap(([keeps, way, levels]) => {
    if (!memories.has(keeps)) memories.set(keeps, oldOf(keeps));
    const own = way.reduce<unknown>(
      (v, name) => (v as Record<string, unknown> | null | undefined)?.[name],
      memories.get(keeps),
    );
    const at = (own as { at?: unknown } | null | undefined)?.at;
    return typeof at === "number" ? levels.slice(0, at).filter(Boolean) : [];
  });
}

/** All that is understood, from the first to the last. What nobody knows the day of comes first. */
export const lit = (): Lit[] =>
  Object.entries(read())
    .flatMap(([skill, { d, h }]) => (d === undefined ? [] : [{ skill, day: d || null, hinted: !!h }]))
    .sort((a, b) => (a.day ?? 0) - (b.day ?? 0));

/** What happened last that one may be glad about: where, and what was understood just now. */
export interface Moment {
  place: string;
  /** The task, by its name in the game. */
  at: string;
  skills: readonly string[];
  /** What was lit in this very moment. */
  lit: readonly string[];
}

/**
 * Listens to how it goes, and lights what was understood. It knows only the name of a task, and it stays on this device.
 */
export class Path {
  #place = "";
  /** The task that one got help with, and the one that didn't work out the last time. */
  #hinted = "";
  #missed = "";
  #last = "";
  #day: () => number;
  /** Told when something went well. */
  glad?: (moment: Moment) => void;

  constructor(day = today) {
    this.#day = day;
    // What was before is read before anything new happens.
    read();
  }
  hear(what: string, at?: string) {
    if (what === "in") {
      this.#place = at ?? "";
      this.#forget();
      return;
    }
    const taught = at ? taughtBy(this.#place, at) : undefined;
    if (!at || !taught) return;
    const { skills, by } = taught;
    if (what === "hint" || what === "steps") {
      this.#hinted = at;
      this.#note(skills);
    }
    if (what === "wrong") this.#missed = at;
    if (what === "right") {
      if (by === "right") {
        const alone = this.#missed !== at && this.#hinted !== at;
        // A name that a whole stage shares is another task each time.
        const again = this.#last === at && /\d/.test(at);
        this.#last = at;
        this.#forget();
        this.#went(at, skills, alone && !again ? 1 : 0);
      } else if (this.#missed === at) this.#missed = "";
    }
    if (what === "over" && by !== "right" && this.#missed !== at) {
      const count = by === "whole" ? ENOUGH : Number(this.#hinted !== at);
      this.#forget();
      this.#went(at, skills, count);
    }
  }
  #forget() {
    this.#hinted = "";
    this.#missed = "";
  }
  #went(at: string, skills: readonly string[], count: number) {
    const now = count ? this.#solved(skills, count) : [];
    this.glad?.({ place: this.#place, at, skills, lit: now });
  }
  /** One asked for help on the way to it. What is already understood stays as it was. */
  #note(skills: readonly string[]) {
    const all = read();
    for (const s of skills) if (all[s]?.d === undefined) all[s] = { n: 0, ...all[s], h: true };
    store.write(all);
  }
  /** Gives what was lit by it. Whoever solves something harder shows also what it stands on, once that was solved before. */
  #solved(skills: readonly string[], by: number): string[] {
    const all = read();
    const under = skills.flatMap((s) => needs.get(s) ?? []).filter((s) => all[s]?.n && !skills.includes(s));
    const now: string[] = [];
    for (const s of new Set([...under, ...skills])) {
      const k = all[s] ?? { n: 0 };
      if (k.d !== undefined) continue;
      const n = k.n + by;
      all[s] = { ...k, n, ...(n >= ENOUGH && { d: this.#day() }) };
      if (n >= ENOUGH) now.push(s);
    }
    store.write(all);
    return now;
  }
}
