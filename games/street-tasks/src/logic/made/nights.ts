import { shuffled } from "../ladder";
import { type Change, KINDS, NEEDS, type NightsTask, nightsTask } from "../nights-item";
import { called } from "./kit";

const CHANGES: readonly Change[] = [...NEEDS, "light+water", "light+warm", "water+warm"];

/** A plant and seven nights. What a plant needs is what it is, so it is the order and the other choices that change. */
export function nights(random: () => number): NightsTask[] {
  const any = <V>(all: readonly V[]) => shuffled(all, random);
  return [
    ...NEEDS.flatMap((about) => {
      const wrong = CHANGES.filter((c) => c !== about);
      return wrong.flatMap((a, i) =>
        wrong
          .slice(i + 1)
          // Two at once is the mistake that one learns from, so one of them is always that.
          .filter((b) => [a, b].some((c) => c.includes("+") && c.includes(about)))
          .map((b) => ({
            id: called("change", [about, a, b]),
            level: 0,
            ask: "change",
            about,
            offers: any([about, a, b]),
          })),
      );
    }),
    ...NEEDS.flatMap((about) =>
      NEEDS.filter((also) => also !== about).map((also) => ({
        id: called("fair", [about, also]),
        level: 1,
        ask: "fair",
        about,
        also,
        offers: any(NEEDS),
      })),
    ),
    ...NEEDS.map((lost) => ({ id: called("read", [lost]), level: 2, ask: "read", lost, offers: any(NEEDS) })),
    ...KINDS.map((kind) => ({
      id: called("dose", [kind]),
      level: 3,
      ask: "dose",
      kind,
      offers: any(["1", "2", "3"]),
    })),
    ...NEEDS.map((about) => ({
      id: called("design", [about]),
      level: 4,
      ask: "design",
      about,
      offers: any(["1:1", "3:3", "0:6"]),
    })),
  ].flatMap((t) => {
    const task = nightsTask.safeParse(t);
    return task.success ? [task.data] : [];
  });
}
