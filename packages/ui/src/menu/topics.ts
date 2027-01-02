import type { MenuItem, MenuTopic } from "@brainy/game-sdk";

/** What is played comes first, and then how it looks and sounds. */
const ORDER: MenuTopic["id"][] = [
  "learn",
  "mine",
  "share",
  "bag",
  "place",
  "character",
  "sound",
  "look",
  "language",
  "tips",
];

/** The sound is chosen in the same words in every game. */
export const soundTopic = (on: boolean, set: (on: boolean) => void): MenuTopic => ({
  id: "sound",
  name: "צליל",
  ask: "מה שומעים?",
  words: ["סאונד", "רעש", "קול", "ווליום", "מוזיקה", "sound", "music", "volume"],
  items: [
    {
      id: "on",
      name: "פועל",
      note: "מוזיקה ואפקטים",
      words: ["להפעיל", "תפעיל", "להדליק", "תדליק", "עם", "on"],
      on,
      pick: () => set(true),
    },
    {
      id: "off",
      name: "שקט",
      note: "בלי שום צליל",
      words: ["בלי", "להשתיק", "תשתיק", "לכבות", "תכבה", "כבוי", "מיוט", "off", "mute", "quiet"],
      on: !on,
      pick: () => set(false),
    },
  ],
});

/**
 * All the signs of one game, in the order they stand. A place is left through the game, which first closes the menu and
 * then covers the way there with light.
 */
export function signsOf(
  game: MenuTopic[],
  app: MenuTopic[] = [],
  { close, leave }: { close(): void; leave(go: () => void): void },
): MenuTopic[] {
  const through = (item: MenuItem): MenuItem => ({
    ...item,
    ...(item.more && { more: { ...item.more, items: item.more.items.map(through) } }),
    pick() {
      close();
      if (!item.on && item.pick) leave(item.pick);
    },
  });
  return [...game, ...app]
    .map((t) => (t.id === "place" ? { ...t, items: t.items.map(through) } : t))
    .sort((a, b) => ORDER.indexOf(a.id) - ORDER.indexOf(b.id));
}
