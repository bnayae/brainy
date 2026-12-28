import type { ComponentType } from "react";

/** A place in the world that leads to a game. The same places exist in every skin. */
export interface Place {
  gameId: string;
  title: string;
  summary: string;
}

/** What a skin gets. A skin decides how the world looks and how you move in it, never which games exist. */
export interface WorldProps {
  places: Place[];
  onEnter(gameId: string): void;
}

export interface WorldSkin {
  id: string;
  title: string;
  /** Loaded only when chosen, so a heavy 3D skin costs nothing to someone who uses another one. */
  load(): Promise<{ default: ComponentType<WorldProps> }>;
}

/** The first skin is the default. To add one: a folder under skins/ and a line here. */
export const skins: [WorldSkin, ...WorldSkin[]] = [
  { id: "day", title: "יום", load: () => import("./skins/day") },
  { id: "night", title: "לילה", load: () => import("./skins/night") },
];

export const skinById = (id: string | null): WorldSkin => skins.find((s) => s.id === id) ?? skins[0];
