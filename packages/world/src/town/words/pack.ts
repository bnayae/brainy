import shelves from "./en.json" with { type: "json" };
import { type Tenses, tenses } from "./tenses";
import type { PlaceId } from "./written";

/** Something that has a word and a picture. */
export interface Thing {
  id: string;
  word: string;
  /** What it is, in Hebrew. */
  means: string;
  /** Where its picture is in `goods.webp`: the column and the row. */
  at: [column: number, row: number];
}
/** So many pictures are beside each other there, and under each other. */
export const GOODS = [4, 4] as const;
/** A word that is learned at the stall: how somebody asks for it there. Its thing is a model (`models.ts`). */
export interface Word extends Omit<Thing, "at"> {
  /** What is said at the stall. The voice says the same (`voice.json`). */
  ask: string;
  /** Words that may not stand beside it: a pine is a tree too, and so nobody could tell which one is meant. */
  never?: readonly string[];
  /** Words that only sound alike. They meet when both are known. */
  close?: readonly string[];
}
/** Words that belong together. Their models come together, so a round stays with one shelf. */
export interface Shelf {
  id: string;
  /** What is on it, in Hebrew. */
  name: string;
  words: readonly Word[];
}
/** One letter that makes another word, on the letter stones. */
export interface Change {
  id: string;
  /** The words, by their id. */
  from: string;
  to: string;
  /** Which letter it is, from the first one. After the last one it is a new one. */
  at: number;
  /** A step is learned after the one before it: the beginning of a word, its middle, and the silent letter at its end. */
  step: number;
  /** The letters to choose from: the right one, and two others. */
  letters: readonly [string, string, string];
  /** What one hears in it, in Hebrew. */
  why: string;
}
/** When something happens, in the order of the circles. */
export const times = ["every", "now", "before"] as const;
export type Time = (typeof times)[number];
/** Something that somebody does, and how it is said at each time. */
export interface Deed {
  id: string;
  /** Where its figure is in `printed.webp`: the column and the row. */
  at: [column: number, row: number];
  forms: Record<Time, string>;
}
/** What the press asks: the picture shows when it happens, and one finds the sentence that says so. */
export interface Scene {
  id: string;
  deed: string;
  time: Time;
  /** What happens now comes first, because one sees it happen. */
  step: number;
}
/** A part of a story: what happens once one went to a thing. */
export interface Part {
  /** What is said, in the language. The voice says the same. */
  says: string;
  /** The same in Hebrew, for whoever asks for help. */
  means: string;
  /** What one sees in the doorway: where it is, and what was found there. */
  sees: readonly [where: string, found?: string];
  /** Where one may go from here. The first two where nobody was yet are to choose from. None: the story is over. */
  to: readonly string[];
}
/** A story that goes where one chooses, and in the end one tells what happened. */
export interface Story {
  id: string;
  start: Part;
  /** Its parts, by the thing that leads there. */
  parts: Readonly<Record<string, Part>>;
  ask: {
    says: string;
    means: string;
    right: string;
    wrong: string;
    why: string;
    /** The word that asks, and what it looks for. */
    word: string;
    seeks: string;
    /** Another question with the same word, about something that is told in one sentence. Help shows it. */
    like: { tells: string; says: string; right: string; wrong: string; why: string };
  };
}
/** A language that one can learn here. Another one is another entry here with its voice, and no code. */
export interface Pack {
  /** Greets whoever chose it, and how the page that is pressed in the street greets too. */
  hello: string;
  words: readonly (Word & Thing)[];
  /** What the letter stones have beside those words. */
  things: readonly (Word & Thing)[];
  /** What is asked for at the stall, shelf after shelf. The next one opens once one knows a little of the one before. */
  shelves: readonly Shelf[];
  changes: readonly Change[];
  /** What the press prints. Its sentences are "she" with one of the forms. */
  deeds: readonly Deed[];
  scenes: readonly Scene[];
  /** When something happens: what one sees now, and what returns on the days of the week. */
  tenses: Tenses;
  /** What is told at the library. Everything one can go to there is one of the words or the things. */
  stories: readonly Story[];
  /** A thing as one would say where to go: "the tree". */
  the(word: string): string;
  /** Around the form, to make a sentence of it. */
  sentence: readonly [before: string, after: string];
  /** How one sees the time in the form, in Hebrew. */
  seen(form: string, time: Time, of: string): string;
  /** What is written in the street, by its place in `places.json`. */
  street: Partial<Record<PlaceId, string>>;
}
export interface Language {
  id: string;
  name: string;
  /** How it says hello, on its page. */
  hello: string;
  /** The letter on its circle. */
  letter: string;
  hue: string;
  /** Without it the page is still rolled up. */
  pack?: Pack;
}

const pages = ["apple", "milk", "book", "door", "tree", "pin", "pine"];
const again = ["door", "book", "apple", "tree", "milk", "pine", "pin"];
const stones = ["CATPIN", "COTPIG", "DOTPEG", "DOGPEN"];
/** What one hears when a letter changes. */
const first = "רק הצליל הראשון השתנה.";
const middle = "רק הצליל שבאמצע השתנה.";
const magic = (vowel: string) => `ה-e בסוף שותקת, וה-${vowel} אומרת את השם שלה.`;
const deeds: readonly Deed[] = [
  { id: "run", at: [0, 0], forms: { every: "runs", now: "is running", before: "ran" } },
  { id: "wave", at: [1, 0], forms: { every: "waves", now: "is waving", before: "waved" } },
  { id: "eat", at: [0, 1], forms: { every: "eats", now: "is eating", before: "ate" } },
  { id: "drink", at: [1, 1], forms: { every: "drinks", now: "is drinking", before: "drank" } },
];
const scene = (deed: string, time: Time): Scene => ({
  id: `${deed}-${time}`,
  deed,
  time,
  step: time === "now" ? 0 : 1,
});
/** Each part says where the story may go on, and whoever listens gets there sooner. Every way comes to the end. */
const stories: readonly Story[] = [
  {
    id: "hat",
    start: {
      says: "Where is my hat?",
      means: "איפה הכובע שלי?",
      sees: ["hat"],
      to: ["tree", "door"],
    },
    parts: {
      tree: {
        says: "No hat in the tree. I see a map!",
        means: "אין כובע בעץ. אני רואה מפה!",
        sees: ["tree", "map"],
        to: ["map", "door", "book"],
      },
      door: {
        says: "My hat is not here. I see a book!",
        means: "הכובע שלי לא כאן. אני רואה ספר!",
        sees: ["door", "book"],
        to: ["book", "tree", "map"],
      },
      map: {
        says: "The map says: go to the pine!",
        means: "המפה אומרת: ללכת אל האורן!",
        sees: ["map"],
        to: ["pine", "apple"],
      },
      book: {
        says: "The book says: look in the pine!",
        means: "הספר אומר: לחפש באורן!",
        sees: ["book"],
        to: ["pine", "pan"],
      },
      apple: {
        says: "Yum, an apple! But where is my hat?",
        means: "טעים, תפוח! אבל איפה הכובע שלי?",
        sees: ["apple"],
        to: ["pine", "pan", "cup"],
      },
      pan: {
        says: "A pan is not a hat! Look again.",
        means: "מחבת היא לא כובע! לחפש שוב.",
        sees: ["pan"],
        to: ["pine", "apple", "cup"],
      },
      cup: {
        says: "No hat in the cup. Look in the pine!",
        means: "אין כובע בספל. לחפש באורן!",
        sees: ["cup"],
        to: ["pine", "map", "book"],
      },
      pine: {
        says: "Here is my hat! It was in the pine.",
        means: "הנה הכובע שלי! הוא היה באורן.",
        sees: ["pine", "hat"],
        to: [],
      },
    },
    ask: {
      says: "Where was my hat?",
      means: "איפה היה הכובע שלי?",
      right: "pine",
      wrong: "door",
      why: "הכובע היה באורן.",
      word: "Where",
      seeks: "בעברית: איפה. מחפשים מקום.",
      like: {
        tells: "The bat is by the door.",
        says: "Where is the bat?",
        right: "door",
        wrong: "book",
        why: "המחבט ליד הדלת.",
      },
    },
  },
  {
    id: "cup",
    start: {
      says: "I want to drink. Where is my cup?",
      means: "אני רוצה לשתות. איפה הספל שלי?",
      sees: ["cup"],
      to: ["door", "tree"],
    },
    parts: {
      door: {
        says: "I open the door. I see a can!",
        means: "אני פותחת את הדלת. אני רואה פחית!",
        sees: ["door", "can"],
        to: ["can", "tree", "bat"],
      },
      tree: {
        says: "No cup in the tree. I see a bat!",
        means: "אין ספל בעץ. אני רואה מחבט!",
        sees: ["tree", "bat"],
        to: ["bat", "door", "can"],
      },
      can: {
        says: "No milk in the can. Look by the book!",
        means: "אין חלב בפחית. לחפש ליד הספר!",
        sees: ["can"],
        to: ["book", "hat"],
      },
      bat: {
        says: "A bat is not a cup! Look by the book.",
        means: "מחבט הוא לא ספל! לחפש ליד הספר.",
        sees: ["bat"],
        to: ["book", "hat"],
      },
      hat: {
        says: "I put on my hat. Now, go to the book!",
        means: "אני חובשת את הכובע. עכשיו אל הספר!",
        sees: ["hat"],
        to: ["book", "can", "bat", "cup"],
      },
      book: {
        says: "Here is my book, and here is my cup!",
        means: "הנה הספר שלי, והנה הספל שלי!",
        sees: ["book", "cup"],
        to: ["cup", "map"],
      },
      map: {
        says: "I do not drink a map! Where is my cup?",
        means: "לא שותים מפה! איפה הספל שלי?",
        sees: ["map"],
        to: ["cup", "hat"],
      },
      cup: {
        says: "Now I drink milk from my cup. Yum!",
        means: "עכשיו אני שותה חלב מהספל שלי. טעים!",
        sees: ["cup", "milk"],
        to: [],
      },
    },
    ask: {
      says: "What was in my cup?",
      means: "מה היה בספל שלי?",
      right: "milk",
      wrong: "apple",
      why: "בספל היה חלב.",
      word: "What",
      seeks: "בעברית: מה. מחפשים דבר, ולא מקום.",
      like: {
        tells: "I see a pin in the can.",
        says: "What is in the can?",
        right: "pin",
        wrong: "map",
        why: "בפחית יש נעץ.",
      },
    },
  },
];
const all = (name: string, texts: readonly string[]) =>
  Object.fromEntries(texts.map((t, i) => [`${name}-${i}`, t]));

/** How somebody asks for something. `tools/words/say.py` says the same. */
const asks = {
  a: (w: string, a: string) => `${a === "a" ? "A" : "An"} ${w}, please!`,
  some: (w: string) => `Some ${w}, please!`,
  can: (w: string, a: string) => `Can I have ${a} ${w}?`,
  see: (w: string, a: string) => `Can you see ${a} ${w}?`,
  look: (w: string, a: string) => `Look! ${a === "a" ? "A" : "An"} ${w}!`,
  where: (w: string) => `Where is the ${w}?`,
};
/** The words of a shelf, from `en.json`. */
interface Row {
  id: string;
  word?: string;
  means: string;
  asks: string;
  never?: string[];
}
const from = (list: readonly Row[]): Word[] =>
  list.map(({ id, means, asks: how, ...more }) => {
    const word = more.word ?? id;
    const ask = asks[how as keyof typeof asks](word, /^[aeiou]/.test(word) ? "an" : "a");
    return { id, word, means, ask, ...(more.never && { never: more.never }) };
  });
const words: Pack["words"] = [
  { id: "apple", word: "apple", ask: "An apple, please!", means: "תפוח", at: [0, 0] },
  { id: "milk", word: "milk", ask: "Some milk, please!", means: "חלב", at: [1, 0] },
  { id: "book", word: "book", ask: "A book, please!", means: "ספר", at: [2, 0] },
  { id: "hat", word: "hat", ask: "Where is my hat?", means: "כובע", at: [3, 0], never: ["cap"] },
  { id: "door", word: "door", ask: "Where is the door?", means: "דלת", at: [0, 1] },
  { id: "tree", word: "tree", ask: "Look! A tree!", means: "עץ", at: [1, 1], never: ["pine"] },
  { id: "pin", word: "pin", ask: "A pin, please!", means: "נעץ", at: [2, 1], close: ["pine"] },
  {
    id: "pine",
    word: "pine",
    ask: "Can you see a pine?",
    means: "עץ אורן",
    at: [3, 1],
    never: ["tree"],
    close: ["pin"],
  },
];
const things: Pack["things"] = [
  { id: "bat", word: "bat", ask: "A bat, please!", means: "מחבט", at: [0, 2] },
  { id: "map", word: "map", ask: "Where is the map?", means: "מפה", at: [1, 2] },
  { id: "pan", word: "pan", ask: "Can I have a pan?", means: "מחבת", at: [2, 2] },
  {
    id: "cap",
    word: "cap",
    ask: "A cap, please!",
    means: "כובע מצחייה",
    at: [3, 2],
    never: ["hat"],
    close: ["cape"],
  },
  { id: "cup", word: "cup", ask: "Can I have a cup?", means: "ספל", at: [0, 3], never: ["can"] },
  { id: "cape", word: "cape", ask: "Look! A cape!", means: "גלימה", at: [1, 3], close: ["cap"] },
  {
    id: "can",
    word: "can",
    ask: "Can you see a can?",
    means: "פחית",
    at: [2, 3],
    never: ["cup"],
    close: ["cane"],
  },
  { id: "cane", word: "cane", ask: "Where is the cane?", means: "מקל הליכה", at: [3, 3], close: ["can"] },
];

export const english: Pack = {
  hello: "Hello!",
  words,
  things,
  shelves: [
    { id: "first", name: "דברים מסביב", words: [...words, ...things, ...from(shelves.first)] },
    { id: "food", name: "אוכל", words: from(shelves.food) },
    { id: "animals", name: "חיות", words: from(shelves.animals) },
    { id: "home", name: "בבית", words: from(shelves.home) },
    { id: "clothes", name: "בגדים", words: from(shelves.clothes) },
    { id: "school", name: "לימוד ומשחק", words: from(shelves.school) },
    { id: "city", name: "בדרך", words: from(shelves.city) },
    { id: "nature", name: "טבע", words: from(shelves.nature) },
    { id: "tools", name: "כלים ומוזיקה", words: from(shelves.tools) },
    { id: "adventure", name: "הרפתקה", words: from(shelves.adventure) },
  ],
  changes: [
    { id: "hat-bat", from: "hat", to: "bat", at: 0, step: 0, letters: ["b", "s", "f"], why: first },
    { id: "cap-map", from: "cap", to: "map", at: 0, step: 0, letters: ["m", "t", "l"], why: first },
    { id: "pin-pan", from: "pin", to: "pan", at: 1, step: 1, letters: ["a", "e", "u"], why: middle },
    { id: "cap-cup", from: "cap", to: "cup", at: 1, step: 1, letters: ["u", "o", "i"], why: middle },
    { id: "pin-pine", from: "pin", to: "pine", at: 3, step: 2, letters: ["e", "s", "t"], why: magic("i") },
    { id: "cap-cape", from: "cap", to: "cape", at: 3, step: 2, letters: ["e", "s", "t"], why: magic("a") },
    { id: "can-cane", from: "can", to: "cane", at: 3, step: 2, letters: ["e", "s", "t"], why: magic("a") },
  ],
  deeds,
  scenes: deeds.flatMap(({ id }) => times.map((time) => scene(id, time))),
  tenses,
  stories,
  the: (word) => (word === "milk" ? word : `the ${word}`),
  sentence: ["She ", "."],
  seen: (form, time, of) =>
    time === "now"
      ? "is ו-ing ביחד: זה קורה עכשיו."
      : time === "every"
        ? "ה-s בסוף: היא עושה את זה כל יום."
        : form.endsWith("ed")
          ? "ה-ed בסוף: זה כבר קרה."
          : `${form} אומרת ש-${of} כבר קרה.`,
  street: {
    banner: "English",
    // One wall is read on the way in, and the other one on the way out.
    ...all("west", ["Every", "word", "opens", "a new", "door"]),
    ...all("east", ["us", "with", "play", "Come", "and"]),
    ...all("page-1", pages),
    ...all("page-2", again),
    ...all("book", Array(5).fill("book")),
    ...all("stone", [..."WORD"]),
    ...all("heap", [..."ARBC"]),
    ...all("press", ["ABC", "ABC"]),
    ...Object.assign({}, ...stones.map((row, j) => all(`tile-${j}`, [...row]))),
  },
};
/** Every language of the street, in the order of the line. Only those with a pack can be chosen. */
export const languages: readonly [Language, ...Language[]] = [
  { id: "en", name: "אנגלית", hello: "Hello", letter: "A", hue: "#3f76bd", pack: english },
  { id: "he", name: "עברית", hello: "שלום", letter: "א", hue: "#c4473f" },
  { id: "es", name: "ספרדית", hello: "Hola", letter: "Ñ", hue: "#3f76bd" },
  { id: "fr", name: "צרפתית", hello: "Bonjour", letter: "É", hue: "#c4473f" },
  { id: "tr", name: "טורקית", hello: "Merhaba", letter: "Ş", hue: "#7a56b8" },
  { id: "it", name: "איטלקית", hello: "Ciao", letter: "O", hue: "#b9791f" },
  { id: "cs", name: "צ'כית", hello: "Ahoj", letter: "Ř", hue: "#2f8f88" },
];
const KEY = "brainy.language";
/** The language that was chosen on this device, if its pack is here. */
export function chosen(): Language | null {
  try {
    const id = localStorage.getItem(KEY);
    return languages.find((l) => l.id === id && l.pack) ?? null;
  } catch {
    return null;
  }
}
export function choose(language: Language) {
  try {
    localStorage.setItem(KEY, language.id);
  } catch {
    // It holds until the street is left.
  }
}
