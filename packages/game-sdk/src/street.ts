import { parsePack, slug } from "./define";
import type { ContentPack, GameDefinition } from "./index";

/**
 * Something that is learned in a street of the world itself: one walks into it, and no gate and no other screen leads to
 * it. What it teaches and its content are declared as in any game, and all of it comes with that street and not before
 * (docs/speed.md). `place` is the street.
 */
export interface StreetDefinition<Item = unknown>
  extends Pick<GameDefinition<Item>, "id" | "title" | "summary" | "subjects" | "skills" | "ages" | "item"> {
  place: string;
  packs: ContentPack<Item>[];
}

/** Declares it, and fails early when the declaration or its content is wrong. */
export function defineStreet<Item>(street: StreetDefinition<Item>): StreetDefinition<Item> {
  slug.parse(street.id);
  if (!street.skills.length) throw new Error(`${street.id}: at least one skill is needed`);
  for (const s of street.skills) slug.parse(s.id);
  if (!street.packs.length) throw new Error(`${street.id}: at least one content pack is needed`);
  return { ...street, packs: street.packs.map((p) => parsePack(street, p)) };
}
