/** The bones that are looked for in every skeleton of the hall. In its shapes each has its place here as its number, from 1 on. */
export const SAME = ["skull", "ribs", "arm", "thigh", "hand"] as const;
export type Same = (typeof SAME)[number];

/** The bones of the hall, for whoever asks about them: in the plate on the floor, and in everybody who stands there. */
export interface Skeletons {
  /** What the bone in the plate is called that lies under a point, or null. */
  under(x: number, z: number): string | null;
  /** One bone stands out: in the person alone, or in everybody. And in the plate, when its name is said. */
  show(bone: Same | null, who?: "one" | "all", plate?: string): void;
  /** All of the plate shines up and goes again, for whoever doesn't get to it. */
  call(on: boolean): void;
}
