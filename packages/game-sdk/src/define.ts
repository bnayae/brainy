import { language, languages } from "@brainy/language";
import { z } from "zod";
import type { ContentPack, GameDefinition } from "./index";

/** Lower-case words with dashes. The same rule is enforced in the database. */
export const slug = z
  .string()
  .regex(/^[a-z0-9]+(-[a-z0-9]+)*$/)
  .max(48);

const source = language === languages[0].id;
/**
 * A line that a player reads, at least so short and at most so long in Hebrew. The same line is longer in most other
 * languages, and a game must not stay closed for that: there tools/texts looks after the lengths.
 */
export const said = (min: number, max: number) =>
  source
    ? z.string().min(min).max(max)
    : z
        .string()
        .min(1)
        .max(Math.ceil(max * 1.8) + 3);

/**
 * The content a game template is played with. The template (code) and the content (data) are always separate,
 * so the same game can run with content from a file, or later from a teacher.
 */
export const packHeader = z.object({
  id: slug,
  gameId: slug,
  title: said(1, 60),
  locale: z.enum(["he", "en"]),
  /** Who gets the credit. Shown to every player. */
  credit: z.string().min(1).max(60),
});
export type PackHeader = z.infer<typeof packHeader>;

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

export { z };
