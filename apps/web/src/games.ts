import { sign as forge } from "@brainy/bronze-forge/sign";
import { sign as electric } from "@brainy/electric-street/sign";
import type { GameDefinition, GameSign, GameView } from "@brainy/game-sdk";
import { fields, mosaic, stage } from "@brainy/geometry-areas/sign";
import { sign as triangles } from "@brainy/geometry-triangles/sign";
import { sign as mistakes } from "@brainy/live-mistakes/sign";
import { sign as sea } from "@brainy/monster-sea/sign";
import { sign as neighbours } from "@brainy/neighbours/sign";
import { sign as physics } from "@brainy/physics-street/sign";
import { sign as quickQuiz } from "@brainy/quick-quiz/sign";
import { sign as rain } from "@brainy/rain-cycle/sign";
import { sign as vessel } from "@brainy/vessel-journey/sign";
import { sign as winds } from "@brainy/wind-sailing/sign";
import type { Part } from "@brainy/world/later";
import { sign as journey } from "@brainy/world-journey/sign";

/**
 * Every game that a player can get to, by its sign alone: the app opens with this list, and the rest comes with the game
 * (docs/speed.md). A game comes in only after an owner approved how it looks and plays (AGENTS.md).
 */
export const games = [
  triangles,
  stage,
  fields,
  mosaic,
  forge,
  rain,
  vessel,
  mistakes,
  physics,
  sea,
  winds,
] as unknown as [GameSign, ...GameSign[]];
/**
 * Not at that standard yet, and nothing leads to them: they are opened by their address. They exist only in the build of
 * the checks, so the code they share doesn't break meanwhile.
 */
const waiting = (import.meta.env.VITE_WAITING_GAMES
  ? [quickQuiz, journey, neighbours, electric]
  : []) as unknown as GameSign[];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);

/** A game that is open: its content and its rules, and what draws it. */
interface Opened {
  game: GameDefinition;
  Game: GameView["default"];
  view: GameView;
}
/** Places that something in a game leads on to, next to where one came from. */
export const leadsOn: Readonly<Record<string, readonly string[]>> = {
  "bronze-forge": ["chemistry"],
  neighbours: ["biology"],
};
const opened = new Map<string, Promise<Opened>>();
/** Brings all of a game at once. It is brought once, and again only after it failed. */
export function opening(sign: GameSign): Promise<Opened> {
  const now = opened.get(sign.id);
  if (now) return now;
  const comes = Promise.all([sign.game(), sign.view()]).then(([{ default: game }, view]) => ({
    game,
    Game: view.default,
    view,
  }));
  opened.set(sign.id, comes);
  comes.catch(() => opened.delete(sign.id));
  return comes;
}
/** What the place of a game is made of in a look, for whoever brings it ahead. The game itself comes along. */
export async function filesOf(id: string | undefined, look: string): Promise<readonly string[]> {
  const sign = id && gameById(id);
  return (sign && (await opening(sign)).view.files?.(look)) || [];
}

/** The gates of the world that lead into a game, and which game it is. */
export const inGames: Record<string, string> = {
  roofs: triangles.id,
  stage: stage.id,
  fields: fields.id,
  mosaic: mosaic.id,
  forge: forge.id,
  rain: rain.id,
  vessel: vessel.id,
  physics: physics.id,
  mirrors: mistakes.id,
  sea: sea.id,
  winds: winds.id,
};

/** The gate that leads into a game. */
export const gateTo = (game?: string) => Object.keys(inGames).find((to) => inGames[to] === game);
/** What a game needs that isn't in the install of the Android app (later.json). Its gate waits closed until it is here. */
export const partOf: Record<string, Part> = {
  [forge.id]: "places",
  [mosaic.id]: "places",
  [rain.id]: "places",
  [vessel.id]: "body",
  [physics.id]: "physics",
  [mistakes.id]: "mouths",
  [sea.id]: "sea",
  [winds.id]: "sea",
  // Only where it can be opened, so that nothing of it is in the app before.
  ...(import.meta.env.VITE_WAITING_GAMES
    ? { [journey.id]: "places" as const, [neighbours.id]: "places" as const }
    : {}),
};

/** A part that not everybody gets comes to whoever is in this place, because the way to what it holds begins there. */
export const comesIn: Partial<Record<Part, string>> = {
  body: "biology",
  languages: "square",
  mouths: "languages",
  physics: "square",
  sea: "square",
};

/** Those whose game waits for an owner: no gate leads there, and they aren't on the map. */
export const shut = Object.keys(inGames).filter((to) => !gameById(inGames[to] as string));

/** The place where the app opens, and where one gets to when there is nothing else to go back to. */
export const home = "square";
