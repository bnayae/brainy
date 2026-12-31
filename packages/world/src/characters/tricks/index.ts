import type { Kind } from "./cast";

/**
 * The powers that a character can have besides its own. Each is a file here with one class, and is loaded only with a
 * character that has it. A new one also needs a drawing for the action button, in actions.tsx.
 */
export const tricks = {
  birds: async (): Promise<Kind> => (await import("./birds")).Birds,
  bow: async (): Promise<Kind> => (await import("./bow")).Bow,
  cloud: async (): Promise<Kind> => (await import("./cloud")).Cloud,
  crane: async (): Promise<Kind> => (await import("./crane")).Crane,
  doors: async (): Promise<Kind> => (await import("./doors")).Doors,
  lock: async (): Promise<Kind> => (await import("./lock")).Lock,
  marble: async (): Promise<Kind> => (await import("./marble")).Marble,
  plane: async (): Promise<Kind> => (await import("./plane")).Plane,
  pull: async (): Promise<Kind> => (await import("./pull")).Pull,
  rings: async (): Promise<Kind> => (await import("./rings")).Rings,
  sign: async (): Promise<Kind> => (await import("./sign")).SkySign,
  stones: async (): Promise<Kind> => (await import("./stones")).Stones,
  truck: async (): Promise<Kind> => (await import("./truck")).Truck,
  wave: async (): Promise<Kind> => (await import("./wave")).Wave,
  whirl: async (): Promise<Kind> => (await import("./whirl")).Whirl,
};
export type TrickName = keyof typeof tricks;
