/**
 * One thing that is learned. What has to come before it is written here and not decided by a school class: in the end
 * every player has a way of their own through all of the skills, whatever game teaches them.
 */
export interface Skill {
  /** The same in every game that teaches it. */
  id: string;
  name: string;
  /** The skills that this one stands on, also of other games. */
  needs: readonly string[];
  /** The class where it is usually learned. Only a place to begin from, for whoever told their class. It never locks. */
  usual?: number;
}

/** What is wrong with the skills of all the games together, in words, and nothing when all is well. */
export function brokenSkills(all: readonly Skill[]): string[] {
  const by = new Map(all.map((s) => [s.id, s]));
  const wrong: string[] = [];
  for (const s of all) {
    for (const n of s.needs) if (!by.has(n)) wrong.push(`${s.id} needs ${n}, which no game teaches`);
    // Whoever needs itself, also through others, can never be reached.
    const seen = new Set<string>();
    const next = [...s.needs];
    for (let id = next.pop(); id; id = next.pop()) {
      if (id === s.id) {
        wrong.push(`${s.id} needs itself`);
        break;
      }
      if (seen.has(id)) continue;
      seen.add(id);
      next.push(...(by.get(id)?.needs ?? []));
    }
  }
  return wrong;
}
