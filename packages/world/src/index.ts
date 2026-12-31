import type { ComponentType } from "react";
import type { Part } from "./later";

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
  /** Also the name of its look: a block in packages/ui/src/tokens.css and a file in street/looks/. */
  id: string;
  title: string;
  /** The part that brings its pictures, when they aren't in the install of the Android app (later.ts). */
  part?: Part;
  /** Loaded only when chosen, so a heavy 3D skin costs nothing to someone who uses another one. */
  load(): Promise<{ default: ComponentType<WorldProps> }>;
}

/** The first skin is the default. To add one: docs/design-guideline.md. */
export const skins: [WorldSkin, ...WorldSkin[]] = [
  { id: "city", title: "ריאליסטי", load: () => import("./skins/city") },
  { id: "sketch", title: "סקיצה", part: "sketch", load: () => import("./skins/sketch") },
];

export const skinById = (id: string | null): WorldSkin => skins.find((s) => s.id === id) ?? skins[0];
