import type { CardSet } from "@brainy/game-sdk";

/** A card for whoever asked for something that is in the game now. Nobody is named, and only a code opens it (codes.ts). */
export default {
  id: "thanks",
  title: "תודה",
  cards: [
    {
      id: "thanks/jump",
      title: "הקפיצה",
      thanks: "נולדה מבקשה שלך",
      text: "הדמות קופצת, וכל מי שמשחק יכול לקפוץ.",
      did: "ביקשת שהדמות תקפוץ.",
      picture: new URL("./jump.webp", import.meta.url).href,
      face: { x: 0.57, y: 0.34, zoom: 2.3 },
      tall: [84, 84],
      wide: [88, 76],
      back: {
        title: "הרעיון היה שלך",
        say: "ביקשת שהדמות תקפוץ, ועכשיו כל מי שמשחק יכול לקפוץ. תודה!",
        paint: () => import("./trail"),
      },
    },
  ],
  ties: [],
} satisfies CardSet as CardSet;
