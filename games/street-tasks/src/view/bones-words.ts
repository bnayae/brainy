import { calledInPlate } from "@brainy/world/town/bones";
import type { BonesState } from "../logic";

/** What is said now, and under it what one does next or what there is to see. */
export function bonesWords({ task, phase, other, hints, found, told, shows }: BonesState, many: number) {
  if (shows)
    return (
      [
        { name: `איפה ${task.name}?`, text: task.hints[0] },
        { name: "זה מסומן בשלד האדם", text: "מחפשים את אותה צורה על הלוח" },
      ][shows.step] ?? { name: `✓ ${task.name}`, text: "אותה צורה, ובאותו מקום בגוף" }
    );
  if (phase === "over")
    return { name: `✓ ${many} עצמות, ואותן בכולם`, text: "אפשר להמשיך אל הלב, בקצה ההיכל" };
  if (phase === "found") return { name: `✓ ${task.name}`, text: task.why[told] };
  const help = task.hints[hints - 1];
  if (other) return { name: `כאן ${calledInPlate(other)}`, text: help ?? `מחפשים את ${task.name}` };
  return {
    name: `איפה ${task.name}?`,
    text: help ?? (found ? "זה מסומן בשלד האדם" : "מגלים אם לכולם אותן עצמות. עומדים על הלוח"),
  };
}
