import type { ComponentType } from "react";
import type { Look } from "./street/quality";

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
  id: Look;
  title: string;
  /** Loaded only when chosen, so a heavy 3D skin costs nothing to someone who uses another one. */
  load(): Promise<{ default: ComponentType<WorldProps> }>;
}

/** The first skin is the default. To add one: a folder under skins/ and a line here. */
export const skins: [WorldSkin, ...WorldSkin[]] = [
  { id: "city", title: "עיר", load: () => import("./skins/city") },
  { id: "sketch", title: "סקיצה", load: () => import("./skins/sketch") },
];

export const skinById = (id: string | null): WorldSkin => skins.find((s) => s.id === id) ?? skins[0];
