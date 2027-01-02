/** The bones that are looked for in every skeleton of the hall. In its shapes each has its place here as its number, from 1 on. */
export const SAME = ["skull", "ribs", "arm", "thigh", "hand"] as const;
export type Same = (typeof SAME)[number];

/**
 * The bones in the plate on the floor, in the order of their numbers there, from 1 on (model/body/plate.py), and what each is
 * called. A game goes by the first, because the second is another one in every language.
 */
export const PLATE = [
  ["skull", "גולגולת"],
  ["mandible", "לסת תחתונה"],
  ["spine", "עמוד השדרה"],
  ["ribs", "צלעות"],
  ["sternum", "עצם החזה"],
  ["clavicle", "עצם הבריח"],
  ["scapula", "עצם השכם"],
  ["humerus", "עצם הזרוע"],
  ["forearm", "עצמות האמה"],
  ["hand", "עצמות כף היד"],
  ["pelvis", "אגן"],
  ["femur", "עצם הירך"],
  ["patella", "פיקת הברך"],
  ["lower_leg", "שוקה ושוקית"],
  ["foot", "עצמות כף הרגל"],
] as const;
export type InPlate = (typeof PLATE)[number][0];
export const calledInPlate = (bone: string): string => PLATE.find(([id]) => id === bone)?.[1] ?? "";

/** The bones of the hall, for whoever asks about them: in the plate on the floor, and in everybody who stands there. */
export interface Skeletons {
  /** Which bone of the plate lies under a point, or null. */
  under(x: number, z: number): InPlate | null;
  /** One bone stands out: in the person alone, or in everybody. And in the plate, when it is said which one. */
  show(bone: Same | null, who?: "one" | "all", plate?: string): void;
  /** All of the plate shines up and goes again, for whoever doesn't get to it. */
  call(on: boolean): void;
}
