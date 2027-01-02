import { mixed, Stop, type StopState } from "./stop";

/**
 * What one finds out about the tree, before anything is made of it. `bark`: how much of its bark one takes. `season`: when
 * one leaves all trees alone. The first answer is the right one.
 */
export const trees = {
  bark: ["strip", "all", "branches"],
  season: ["spring", "autumn", "winter"],
} as const;
export type Tree = keyof typeof trees;
/** And how the wood gets soft. `soft`: by what. `steam`: what keeps the steam where it is needed. */
export const woods = {
  soft: ["stones", "sun", "hammer"],
  steam: ["cover", "stir", "fan"],
} as const;
export type Wood = keyof typeof woods;
/** What stands highest, once the steam has opened it. */
export const stands = ["ends", "middle", "level"] as const;
export type CanoeAnswer =
  (typeof trees)[Tree][number] | (typeof woods)[Wood][number] | (typeof stands)[number];
/**
 * `forest`: who else needs the trees. `house`: what is made of wood here. `fire`: the stones from near. `grain`: the wood from
 * near. `pod`: a pod of peas that opens like its sides.
 */
export type CanoePoint = "forest" | "house" | "fire" | "grain" | "pod";
export interface CanoeTask {
  tree: Tree;
  wood: Wood;
  offers: readonly [readonly CanoeAnswer[], readonly CanoeAnswer[], readonly CanoeAnswer[]];
}
/** 0: the tree. 1: the steam. 2: it opens. */
export type CanoeState = StopState<CanoeTask, CanoeAnswer, CanoePoint>;
export interface CanoeKept {
  tree: Tree;
  wood: Wood;
  round: number;
}
/** Seconds: one goes to the forest, works at the canoe, and sees how it opens and is carried to the water. */
export const STEAMS = { tree: 3, wood: 6.4, opens: 7.2 } as const;

const all = { tree: Object.keys(trees) as Tree[], wood: Object.keys(woods) as Wood[] };
const taskOf = ({ tree, wood }: Pick<CanoeKept, "tree" | "wood">, random: () => number): CanoeTask => ({
  tree,
  wood,
  offers: [
    mixed<CanoeAnswer>(trees[tree], random),
    mixed<CanoeAnswer>(woods[wood], random),
    mixed<CanoeAnswer>(stands, random),
  ],
});
export const canoeTask = (random: () => number, first = false): CanoeTask =>
  taskOf(
    {
      tree: first ? "bark" : (mixed(all.tree, random)[0] as Tree),
      wood: first ? "soft" : (mixed(all.wood, random)[0] as Wood),
    },
    random,
  );
function found(kept: unknown): CanoeKept | null {
  if (typeof kept !== "object" || !kept) return null;
  const { tree, wood, round } = kept as Partial<CanoeKept>;
  if (!tree || !all.tree.includes(tree) || !wood || !all.wood.includes(wood)) return null;
  return [0, 1, 2].includes(round as number) ? { tree, wood, round: round as number } : null;
}

/** A woman on the coast of Canada opens a canoe, which was carved out of one cedar, with steam. */
export class Canoe extends Stop<CanoeTask, CanoeAnswer, CanoePoint> {
  protected readonly rounds = 3;

  constructor(random: () => number, first = false, kept?: unknown) {
    const was = found(kept);
    super(was ? taskOf(was, random) : canoeTask(random, first), was?.round);
  }
  get keeps(): CanoeKept {
    const { task, round } = this.state;
    return { tree: task.tree, wood: task.wood, round };
  }
  protected get offers(): readonly CanoeAnswer[] {
    const { round, task } = this.state;
    return task.offers[round] ?? task.offers[2];
  }
  protected get is(): CanoeAnswer {
    const { round, task } = this.state;
    return [trees[task.tree][0], woods[task.wood][0], stands[0]][round] ?? stands[0];
  }
  protected get takes(): number {
    return [STEAMS.tree, STEAMS.wood, STEAMS.opens][this.state.round] ?? STEAMS.opens;
  }
  /** It opens as it does, whatever was guessed, so that one has seen it. */
  protected override get tells(): boolean {
    return this.state.round === 2;
  }
  protected get sides(): readonly CanoePoint[] {
    return [["forest", "house"] as const, ["fire", "grain"] as const, ["pod", "grain"] as const][
      this.state.round
    ] as readonly CanoePoint[];
  }
}
