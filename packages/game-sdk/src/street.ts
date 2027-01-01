import { type ContentPack, type GameDefinition, parsePack, slug } from "./index";

/**
 * Something that is learned in a street of the world itself: one walks into it, and no gate and no other screen leads to
 * it. What it teaches and its content are declared as in any game. `place` is the street, and `load` brings what happens
 * there, together with that street and not before.
 */
export interface StreetDefinition<Item = unknown>
  extends Pick<GameDefinition<Item>, "id" | "title" | "summary" | "subjects" | "skills" | "ages" | "item"> {
  place: string;
  packs: ContentPack<Item>[];
  /** It gives the function that makes it, for whoever draws the street (packages/world/src/town/plays). */
  load(): Promise<{ default: unknown }>;
}

/** Declares it, and fails early when the declaration or its content is wrong. */
export function defineStreet<Item>(street: StreetDefinition<Item>): StreetDefinition<Item> {
  slug.parse(street.id);
  if (!street.skills.length) throw new Error(`${street.id}: at least one skill is needed`);
  for (const s of street.skills) slug.parse(s.id);
  if (!street.packs.length) throw new Error(`${street.id}: at least one content pack is needed`);
  return { ...street, packs: street.packs.map((p) => parsePack(street, p)) };
}
