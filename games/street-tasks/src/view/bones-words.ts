import type { BonesState } from "../logic";

/** What is said now, and under it what one does next or what there is to see. */
export function bonesWords({ task, phase, other, hints, found, told }: BonesState, many: number) {
  if (phase === "over")
    return { name: `✓ ${many} עצמות, ואותן בכולם`, text: "אפשר להמשיך אל הלב, בקצה ההיכל" };
  if (phase === "found") return { name: `✓ ${task.name}`, text: task.why[told] };
  const help = [...task.hints, "עכשיו זה מסומן על הלוח"][hints - 1];
  if (other) return { name: `כאן ${other}`, text: help ?? `מחפשים את ${task.name}` };
  return {
    name: `איפה ${task.name}?`,
    text: help ?? (found ? "זה מסומן בשלד האדם" : "עומדים עליה על הלוח שברצפה"),
  };
}
