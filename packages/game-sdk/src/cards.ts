import type { ComponentType } from "react";

/** A card that is drawn in code has this size, in units of its own. */
export const CARD = { w: 332, h: 443 } as const;
/**
 * Draws the back of a card at a moment, in seconds since it was turned. `calm`: whoever asked for less motion sees only one
 * picture, the one that shows the idea best.
 */
export type Paint = (
  x: CanvasRenderingContext2D,
  t: number,
  calm: boolean,
  picture: HTMLImageElement,
) => void;
/** A drawing as it is brought: what it needs before its first picture, and what it lets go of when nobody looks any more. */
export interface Drawing {
  default: Paint;
  ready?(): Promise<unknown>;
  close?(): void;
}
/** A back that lives: a name for the idea, a few lines, and behind them a drawing that moves. */
export interface Living {
  title: string;
  say: string;
  /** Brought only when the card is opened. */
  paint(): Promise<Drawing>;
  /** Round buttons on it. Each tells one thing more in the same place, and leaves it again with a second press. */
  more?: readonly Bubble[];
}
export interface Bubble {
  /** One word, under the button. */
  name: string;
  /** Its drawing: a path in a square of 24. */
  icon: string;
  side: "left" | "right";
  title: string;
  say: string;
  /** Without it the drawing of the card goes on behind the words. */
  paint?(): Promise<Drawing>;
}

/**
 * What is collected. A card comes when something was understood, and never by luck or by speed: all cards are equal, there
 * are no two of the same, and none is ever lost. A subject has one set, whatever games its cards come from.
 */
export interface Card {
  /** The set and its own name, such as `greece/talos`. */
  id: string;
  title: string;
  /** Who or what it is. */
  text: string;
  /** What the player did to get it. */
  did: string;
  /** The address of its picture, three wide and four high. */
  picture: string;
  /** What of the picture is seen in its star: the middle, from 0 to 1, and how many times larger. */
  face: { x: number; y: number; zoom: number };
  /** Where its star stands in the sky, in hundredths: on a screen that is upright, and on one that lies on its side. */
  tall: [x: number, y: number];
  wide: [x: number, y: number];
  /** Without it the back has the words alone, over the picture out of focus. */
  back?: Living;
  /** For whoever asked for something that is in the game now: with a heart, and a line of its own under the name. */
  thanks?: string;
}
/** Two cards that belong together. The line between them is drawn once both are held. */
export interface Tie {
  between: [string, string];
  /** What it is that ties them, in one short sentence. */
  say: string;
}
export interface CardSet {
  id: string;
  title: string;
  cards: Card[];
  ties: Tie[];
}
/** What a game is given to work with the collection. The app keeps it, for all the games together. */
export interface Cards {
  held: readonly string[];
  give(id: string): void;
  /** The whole collection. The game shows it over itself, so that the way back leads to the same point. */
  Page: ComponentType<CardsPage>;
}
export interface CardsPage {
  /** The card that is open in it. */
  card: string | null;
  onCard(id: string | null): void;
  onClose(): void;
}

/** The lines that are drawn: those between two cards that are held. With `id`, only the ones of that card. */
export const tiesOf = (set: CardSet, held: readonly string[], id?: string): Tie[] =>
  set.ties.filter((t) => t.between.every((c) => held.includes(c)) && (!id || t.between.includes(id)));

/** All that is written on a back that lives. */
const backWords = ({ back }: Card) =>
  back ? [back, ...(back.more ?? [])].flatMap(({ title, say }) => [title, say]) : [];
/** What is wrong with a set, in words. For the tests of whoever makes one. */
export function cardProblems(set: CardSet): string[] {
  const out: string[] = [];
  const ids = set.cards.map((c) => c.id);
  if (new Set(ids).size !== ids.length) out.push("two cards share an id");
  for (const c of set.cards) {
    if (!c.id.startsWith(`${set.id}/`)) out.push(`${c.id} doesn't begin with ${set.id}/`);
    if (!c.picture) out.push(`${c.id} has no picture`);
    for (const words of [c.title, c.text, c.did, ...backWords(c)])
      if (words.length < 2 || words.length > 100) out.push(`${c.id}: "${words}" is too short or too long`);
    for (const [x, y] of [c.tall, c.wide])
      if (x < 12 || x > 88 || y < 8 || y > 88) out.push(`${c.id} stands too close to the edge`);
  }
  for (const t of set.ties) {
    for (const c of t.between) if (!ids.includes(c)) out.push(`"${t.say}" leads to ${c}, and it isn't there`);
    if (t.between[0] === t.between[1]) out.push(`"${t.say}" ties a card to itself`);
    if (t.say.length > 40) out.push(`"${t.say}" is too long for a line in the sky`);
  }
  return out;
}
