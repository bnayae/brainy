import { sign as forge } from "@brainy/bronze-forge/sign";
import { sign as race } from "@brainy/ear-race/sign";
import { sign as electric } from "@brainy/electric-street/sign";
import type { GameDefinition, GameSign, GameView } from "@brainy/game-sdk";
import { fields, mosaic, stage } from "@brainy/geometry-areas/sign";
import { sign as triangles } from "@brainy/geometry-triangles/sign";
import { fits } from "@brainy/language";
import { sign as mistakes } from "@brainy/live-mistakes/sign";
import { sign as mine } from "@brainy/mine/sign";
import { sign as sea } from "@brainy/monster-sea/sign";
import { sign as physics } from "@brainy/physics-street/sign";
import { sign as potions } from "@brainy/potions/sign";
import { sign as quickQuiz } from "@brainy/quick-quiz/sign";
import { sign as rain } from "@brainy/rain-cycle/sign";
import { sign as states } from "@brainy/states-journey/sign";
import { sign as vessel } from "@brainy/vessel-journey/sign";
import { sign as winds } from "@brainy/wind-sailing/sign";
import type { Part } from "@brainy/world/later";
import { places as all } from "@brainy/world/town/places";

/**
 * Every game that a player can get to, by its sign alone: the app opens with this list, and the rest comes with the game
 * (docs/speed.md). A game comes in only after an owner approved how it looks and plays (AGENTS.md).
 */
const made = [
  triangles,
  stage,
  fields,
  mosaic,
  forge,
  mine,
  rain,
  vessel,
  mistakes,
  race,
  physics,
  potions,
  sea,
  winds,
  states,
] as unknown as [GameSign, ...GameSign[]];
/**
 * A place or a game that is made for some languages only isn't there at all in the others: no gate, no sign, no pin on
 * the map, nothing in the search and no hint that leads to it. What is behind a place goes with it.
 */
export const games = made.filter((g) => fits(g)) as typeof made;
export const places = all.filter((p) => fits(p));
/**
 * Not at that standard yet, and nothing leads to them: they are opened by their address. They exist only in the build of
 * the checks, so the code they share doesn't break meanwhile.
 */
const waiting = (import.meta.env.VITE_WAITING_GAMES ? [quickQuiz, electric] : []) as unknown as GameSign[];

export const gameById = (id: string) => [...games, ...waiting].find((g) => g.id === id);

/** A game that is open: its content and its rules, and what draws it. */
interface Opened {
  game: GameDefinition;
  Game: GameView["default"];
  view: GameView;
}
/** Places that something in a game leads on to, next to where one came from. */
export const leadsOn: Readonly<Record<string, readonly string[]>> = {
  "bronze-forge": ["chemistry", "mine"],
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
  potions: potions.id,
  race: race.id,
  sea: sea.id,
  winds: winds.id,
  mine: mine.id,
  states: states.id,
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
  [mine.id]: "mine",
  [mistakes.id]: "mouths",
  [potions.id]: "potions",
  [race.id]: "race",
  [sea.id]: "sea",
  [winds.id]: "sea",
  [states.id]: "states",
};

/** A part that not everybody gets comes to whoever is in this place, because the way to what it holds begins there. */
export const comesIn: Partial<Record<Part, string>> = {
  body: "biology",
  languages: "square",
  mine: "forge",
  mouths: "languages",
  physics: "square",
  potions: "chemistry",
  race: "languages",
  sea: "square",
  states: "chemistry",
};

/**
 * What nothing leads to: the games that wait for an owner, and what isn't for the language that was chosen. No gate leads
 * there, and they aren't on the map.
 */
export const shutIn = (id?: string) => [
  ...Object.keys(inGames).filter((to) => {
    const game = gameById(inGames[to] as string);
    return !game || !fits(game, id);
  }),
  ...all.filter((p) => !fits(p, id)).map((p) => p.id),
];
export const shut = shutIn();

/** The place where the app opens, and where one gets to when there is nothing else to go back to. */
export const home = "square";
