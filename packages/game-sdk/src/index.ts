import type { ComponentType, ReactNode } from "react";
import { z } from "zod";
import type { Cards } from "./cards";
import type { Finds } from "./finds";
import type { MenuTopic } from "./menu";
import type { Skill } from "./skill";

/** Lower-case words with dashes. The same rule is enforced in the database. */
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(48);

/**
 * The content a game template is played with. The template (code) and the content (data) are always separate,
 * so the same game can run with content from a file, or later from a teacher.
 */
export const packHeader = z.object({
  id: slug,
  gameId: slug,
  title: z.string().min(1).max(60),
  locale: z.enum(["he", "en"]),
  /** Who gets the credit. Shown to every player. */
  credit: z.string().min(1).max(60),
});
export type PackHeader = z.infer<typeof packHeader>;
export type ContentPack<Item> = PackHeader & { items: Item[] };

export interface GameResult {
  correct: number;
  total: number;
  durationMs: number;
}

/**
 * A live room with other players. Games send small typed facts ("I answered 3"), never free text:
 * players may be children who don't know each other.
 */
export interface RoomSession {
  readonly me: string;
  /** Player ids that are connected now, `me` included. */
  players(): string[];
  /** A name the system picked. Never something a player typed. */
  nameOf(playerId: string): string;
  send(event: string, value: number): void;
  /** Returns a function that stops listening. */
  on(event: string, listener: (playerId: string, value: number) => void): () => void;
  onPlayers(listener: () => void): () => void;
}

/** Another place that one can go to from a game: through a gate in its own world, and from the sign of places in its menu. */
export interface Way {
  id: string;
  title: string;
  /** What one does there, in a few words. */
  summary: string;
  go(): void;
}

/** What a game remembers on this device between visits. The app keeps it, and the game checks what it reads. */
export interface Keep {
  read(): unknown;
  write(value: unknown): void;
}
/**
 * A way to something close to it in another subject. It is only a quiet sign: nothing of the other subject is shown
 * before the player presses it, and whoever doesn't goes on as if it wasn't there.
 */
export interface Link {
  id: string;
  /** What it is about, in a few words. */
  title: string;
  /** Why the two belong together, in one sentence. */
  why: string;
  /** What is told right here, before one decides whether to go there. */
  taste: string[];
  /** Goes there. The way back leads to the same point. */
  go(): void;
}

/** What waits in the middle of a game, as the map tells it. */
export interface Midway {
  title: string;
  /** A small drawing of the task itself. */
  drawing: ReactNode;
  /** Goes on with help, where there is some. */
  help?(): void;
}
export interface GameProps<Item> {
  content: ContentPack<Item>;
  /** The name of the look of the world. Only for what draws the game: the logic never sees it. */
  look: string;
  /**
   * The id of the character that the player chose. It may change in the middle of a game, and nothing starts over. Without
   * it the world takes its first one.
   */
  character?: string;
  /** Present only when the game is played with others. */
  room?: RoomSession;
  onFinish(result: GameResult): void;
  /**
   * Leaves the game. Only for a game that draws its own frame. Without it the game is the first screen of the app, so it
   * shows no way back.
   */
  onLeave?(): void;
  /** Where one can go from here. */
  ways?: Way[];
  /** The id of the place that one came from, so that one arrives at the gate that leads there. */
  from?: string;
  /** What the game remembers for good, such as what was built. What waits in the middle goes to `onSave`. */
  keep?: Keep;
  /** Something was finished or understood in the game. It doesn't know what that may lead to. */
  onMoment?(name: string): void;
  /** What the last moment leads to, when there is something. */
  link?: Link;
  /** The cards that were collected, in all the games. Without it nothing is collected. */
  cards?: Cards;
  /** What was found in the area of this game. Without it nothing is found there. */
  finds?: Finds;
  /**
   * Opens the map over the game. In a game that draws its own frame its button stands where the way back is otherwise, so
   * nobody has to finish anything to go elsewhere. With `mid`, the map offers to go on with what is in the middle.
   */
  onMap?(mid?: Midway): void;
  /** Something lies over all of the game, such as the map: meanwhile it stands still and is silent. */
  covered?: boolean;
  /** What the game gave to `onSave` the last time, also after the app was closed. The game checks it, for it may be old. */
  saved?: unknown;
  /** Keeps on this device what waits in the middle. Null: nothing waits. */
  onSave?(value: unknown): void;
  /** What the app adds to the menu of a game that draws its own frame, such as the look of the world. */
  topics?: MenuTopic[];
  /** Explanations of how to play are shown over the game. Off unless the player asked for them in the settings. */
  tips?: boolean;
}

export interface GameDefinition<Item = unknown> {
  id: string;
  title: string;
  summary: string;
  /** School subjects, used for finding games. */
  subjects: string[];
  /** What is learned here, and what each skill stands on. */
  skills: Skill[];
  ages: { from: number; to?: number };
  players: { min: number; max: number };
  /**
   * The game fills the whole screen: it draws its own `Frame`, shows its own summary, and offers another round.
   * `onFinish` then only saves the score, and may be called again after another round.
   */
  ownScreen?: boolean;
  /** Checks one content item. Content from outside the repository must pass it too. */
  item: z.ZodType<Item>;
  packs: ContentPack<Item>[];
  /**
   * Loaded only when the game is opened, or quietly while another one is played, so the first screen stays small. `files`
   * says what its place is made of in a look, so that these can come ahead too.
   */
  load(): Promise<{ default: ComponentType<GameProps<Item>>; files?(look: string): readonly string[] }>;
}

/** Declares a game and fails early when the declaration or its content is wrong. */
export function defineGame<Item>(game: GameDefinition<Item>): GameDefinition<Item> {
  slug.parse(game.id);
  if (game.players.min < 1 || game.players.max < game.players.min || game.players.max > 8)
    throw new Error(`${game.id}: players must be between 1 and 8`);
  if (game.skills.length === 0) throw new Error(`${game.id}: at least one skill is needed`);
  for (const s of game.skills) slug.parse(s.id);
  if (game.packs.length === 0) throw new Error(`${game.id}: at least one content pack is needed`);
  const ids = new Set(game.packs.map((p) => p.id));
  if (ids.size !== game.packs.length) throw new Error(`${game.id}: two content packs share an id`);
  return { ...game, packs: game.packs.map((p) => parsePack(game, p)) };
}

export function parsePack<Item>(
  game: Pick<GameDefinition<Item>, "id" | "item">,
  raw: unknown,
): ContentPack<Item> {
  const pack = packHeader.extend({ items: z.array(game.item).min(1).max(200) }).parse(raw);
  if (pack.gameId !== game.id) throw new Error(`Content pack ${pack.id} belongs to ${pack.gameId}`);
  return pack as ContentPack<Item>;
}

export function scoreOf({ correct, total }: GameResult): number {
  return total > 0 ? Math.round((100 * Math.min(Math.max(correct, 0), total)) / total) : 0;
}

export * from "./cards";
export * from "./finds";
export * from "./menu";
export * from "./skill";
export * from "./street";
export { z };
