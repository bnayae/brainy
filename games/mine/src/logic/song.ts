/** The three tunnels, from left to right: ●, ●● and ●●●. */
export const tunnels = [0, 1, 2] as const;
export type Tunnel = (typeof tunnels)[number];
/** What happens to her song with each step closer to the gas. */
export type Step = { by: "halves" } | { by: "less"; less: number };
/** How many notes she sings where the air is good, where there is a little gas, and where it hides. */
export type Songs = readonly [full: number, some: number, few: number];

export function nextOf(step: Step, notes: number): number {
  return step.by === "less" ? notes - step.less : notes / 2;
}
export const songsOf = (step: Step, full: number): Songs => {
  const some = nextOf(step, full);
  return [full, some, nextOf(step, some)];
};
