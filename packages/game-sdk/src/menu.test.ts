import { expect, test } from "vitest";
import { chosenIn, distance, type MenuTopic, meantBy, search } from "./menu";

const topics: MenuTopic[] = [
  {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    items: [
      {
        id: "practice",
        name: "אימון",
        words: ["להתאמן", "תרגול"],
        on: true,
        more: {
          ask: "באיזה שלב?",
          items: [
            { id: "count", name: "סופרים אריחים" },
            { id: "rows", name: "שורות שלמות", on: true },
          ],
        },
      },
      { id: "test", name: "מבחן", words: ["בחינה", "לבחון"] },
    ],
  },
  {
    id: "place",
    name: "מקום",
    ask: "לאן הולכים?",
    words: ["אזור", "משחק"],
    items: [
      { id: "a", name: "רחוב הגגות", note: "משולשים וזוויות", on: true },
      { id: "b", name: "רחבות האור", note: "שטחים" },
    ],
  },
  {
    id: "sound",
    name: "צליל",
    ask: "מה שומעים?",
    words: ["סאונד", "רעש", "קול"],
    items: [
      { id: "on", name: "פועל", words: ["להפעיל", "להדליק", "עם"], on: true },
      { id: "off", name: "שקט", words: ["בלי", "להשתיק", "לכבות", "תכבה", "כבוי"] },
    ],
  },
  {
    id: "look",
    name: "מראה",
    ask: "איך העולם נראה?",
    items: [
      { id: "real", name: "ריאליסטי", words: ["צבע"], on: true },
      { id: "sketch", name: "סקיצה", words: ["שחור לבן", "ציור"] },
    ],
  },
  {
    id: "tips",
    name: "הסברים",
    ask: "להציג הסברים על המסך?",
    items: [
      { id: "on", name: "מוצגים", words: ["להפעיל", "להדליק"] },
      { id: "off", name: "כבויים", words: ["בלי", "לכבות"], on: true },
    ],
  },
];
const first = (text: string) => {
  const hit = search(topics, text)[0];
  return hit && `${hit.topic.id}/${hit.item.id}`;
};

test("what is chosen now is told with the choice inside it", () => {
  expect(topics.map(chosenIn)).toEqual(["אימון, שורות שלמות", "רחוב הגגות", "פועל", "ריאליסטי", "כבויים"]);
});

test.each([
  ["סקיצה", "look/sketch"],
  ["סקי", "look/sketch"],
  // One letter that is wrong, missing, too many, or in the wrong place.
  ["סקיצא", "look/sketch"],
  ["סקצה", "look/sketch"],
  ["סקייצה", "look/sketch"],
  ["סיקצה", "look/sketch"],
  ["ראליסטי", "look/real"],
  ["רחבוט האור", "place/b"],
  ["מבחנ", "learn/test"],
  ["סְקִיצָה", "look/sketch"],
  // The keyboard was left in English.
  ["xehmv", "look/sketch"],
  ["ncji", "learn/test"],
  // Other words, and what it is about.
  ["שחור לבן", "look/sketch"],
  ["שטחים", "place/b"],
  ["זוויות", "place/a"],
  ["שורות", "learn/rows"],
  // Whole sentences, also as they are said.
  ["בלי צליל", "sound/off"],
  ["תכבה את הרעש", "sound/off"],
  ["אני רוצה מבחן בבקשה", "learn/test"],
  ["תעביר אותי לרחבות האור", "place/b"],
  ["בלי הסברים", "tips/off"],
  ["להפעיל הסברים", "tips/on"],
  ["אני רוצה שהעולם יהיה בשחור לבן", "look/sketch"],
])("%s finds %s", (text, id) => {
  expect(first(text)).toBe(id);
});

test("a word that only looks alike a little isn't found", () => {
  expect(search(topics, "שחור").map((h) => h.item.id)).toEqual(["sketch"]);
});

test("a topic brings all its choices, and nothing else first", () => {
  expect(
    search(topics, "מראה")
      .slice(0, 2)
      .map((h) => h.item.id),
  ).toEqual(["real", "sketch"]);
});

test.each(["", "   ", "?!", "פיצה עם זיתים", "קקקק", "qqqq"])("nothing is found for “%s”", (text) => {
  expect(search(topics, text)).toEqual([]);
});

test("a sentence is taken as one choice only when it is clear", () => {
  expect(meantBy(topics, "תעבור לסקיצה")?.item.id).toBe("sketch");
  expect(meantBy(topics, "בלי צליל")?.item.id).toBe("off");
  expect(meantBy(topics, "מראה")).toBeNull();
  expect(meantBy(topics, "לכבות")).toBeNull();
  expect(meantBy(topics, "מה השעה")).toBeNull();
});

test("the distance counts a wrong, a missing and an extra letter, and two that changed places", () => {
  expect(distance("abcd", "abxd", 2)).toBe(1);
  expect(distance("abcd", "abd", 2)).toBe(1);
  expect(distance("abcd", "abccd", 2)).toBe(1);
  expect(distance("abcd", "acbd", 2)).toBe(1);
  expect(distance("ab", "abcdef", 2)).toBe(3);
});
