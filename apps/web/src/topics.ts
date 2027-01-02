import type { MenuTopic } from "@brainy/game-sdk";
import { choose, language, offered } from "@brainy/language";
import { skins, type WorldSkin } from "@brainy/world";
import type { Character } from "@brainy/world/characters/list";
import { titles } from "@brainy/world/town/places";
import type { Coming } from "./skin";

/** What isn't in the install of the Android app, on its way. */
export const onItsWay = ({ share, failed }: { share: number; failed?: boolean }) =>
  failed ? "צריך אינטרנט כדי להביא" : `בדרך לכאן, ${Math.floor(share * 100)}%`;

/**
 * The places of the world and the games in them. Going somewhere is what the map is for, so there is no sign for it, and
 * the search still finds every place by its name. A new one appears there by itself.
 */
export const placeTopic = (
  here: string,
  all: { id: string; title: string; summary: string; subjects?: string[]; go?: () => void }[],
): MenuTopic => ({
  id: "place",
  hidden: true,
  name: "מקום",
  ask: "לאן הולכים?",
  words: ["אזור", "משחק", "עולם", "place", "game"],
  items: all.map((w) => ({
    id: w.id,
    name: w.title,
    note: w.summary,
    words: w.subjects,
    on: w.id === here,
    pick: w.go,
  })),
});

/** What is one's own: one door to it, the same in every menu. It opens as a page (`signs` of the app's page). */
export const mineTopic = (cards: number): MenuTopic => ({
  id: "mine",
  name: "האזור שלי",
  ask: "מה כבר גיליתי?",
  words: ["קלפים", "קלף", "אוסף", "כוכבים", "קוד", "תודה", "הישגים", "cards", "mine"],
  items: [
    {
      id: "open",
      name: "האזור שלי",
      note: cards ? (cards === 1 ? "קלף אחד" : `${cards} קלפים`) : "מה שגיליתי",
    },
  ],
});

/**
 * What can be shown to somebody: where one is now, the mountain, and a page for a grown-up. Each opens a page that shows
 * exactly what would be sent (`signs` of the app's page).
 */
export const shareTopic = (place: string, done: () => boolean): MenuTopic => ({
  id: "share",
  name: "שיתוף",
  ask: "מה רוצים להראות?",
  words: ["לשתף", "לשלוח", "להראות", "תמונה", "צילום", "סיכום", "הורים", "מורה", "share", "send"],
  // Asked each time that the menu is drawn, so it is right also after something went well in the middle of a game.
  get items() {
    return [
      { id: "now", name: titles[place] ?? "איפה אני", note: done() ? "הצלחתי עכשיו" : "איפה אני עכשיו" },
      { id: "mountain", name: "ההר שלי", note: "ההתקדמות שלי" },
      { id: "summary", name: "סיכום", note: "להורה או למורה" },
    ];
  },
});

/** Everyone one can play as. While there is only one, there is nothing to choose. */
export const characterTopic = (
  characters: readonly Character[],
  now: Character,
  set: (id: string) => void,
): MenuTopic[] =>
  characters.length < 2
    ? []
    : [
        {
          id: "character",
          name: "דמות",
          ask: "עם מי משחקים?",
          words: ["דמויות", "שחקן", "גיבור", "character", "player"],
          items: characters.map((c) => ({
            id: c.id,
            name: c.name.he,
            words: [c.name.en],
            picture: c.face,
            on: c === now,
            pick: () => set(c.id),
          })),
        },
      ];

const lookWords: Record<string, { note: string; words: string[] }> = {
  city: { note: "צבע ואור", words: ["צבעוני", "צבעים", "אמיתי", "עיר", "realistic"] },
  sketch: { note: "קווים בשחור לבן", words: ["ציור", "שרטוט", "עיפרון", "sketch"] },
};
export const lookTopic = (now: WorldSkin, set: (id: string) => void, coming?: Coming): MenuTopic => ({
  id: "look",
  name: "מראה",
  ask: "איך העולם נראה?",
  words: ["נראות", "עיצוב", "סגנון", "גרפיקה", "סקין", "look", "skin"],
  items: skins.map((k) => ({
    id: k.id,
    name: k.title,
    ...lookWords[k.id],
    ...(coming?.id === k.id && { note: onItsWay(coming) }),
    on: k === now,
    pick: () => set(k.id),
  })),
});

/** What the app is written in. Each has its own name, so that one finds it also when everything else can't be read. */
export const languageTopic = (): MenuTopic[] =>
  offered.length < 2
    ? []
    : [
        {
          id: "language",
          name: "שפה",
          ask: "באיזו שפה משחקים?",
          words: [
            "שפות",
            "לשון",
            "תרגום",
            "language",
            "languages",
            "שפה",
            "עברית",
            "אנגלית",
            "english",
            "hebrew",
          ],
          items: offered.map((l) => ({
            id: l.id,
            name: l.name,
            words: [l.id],
            on: l.id === language,
            pick: () => choose(l.id),
          })),
        },
      ];

export const tipsTopic = (on: boolean, set: (on: boolean) => void): MenuTopic => ({
  id: "tips",
  name: "הסברים",
  ask: "להציג הסברים על המסך?",
  words: ["הסבר", "עזרה", "הוראות", "טיפים", "help", "tips"],
  items: [
    {
      id: "off",
      name: "כבויים",
      note: "רק המשחק",
      words: ["בלי", "לכבות", "תכבה", "להסתיר", "off"],
      on: !on,
      pick: () => set(false),
    },
    {
      id: "on",
      name: "מוצגים",
      note: "כמה שניות, ונעלמים",
      words: ["להפעיל", "תפעיל", "להדליק", "תדליק", "עם", "להציג", "on"],
      on,
      pick: () => set(true),
    },
  ],
});
