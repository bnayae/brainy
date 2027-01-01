import type { PlaceId } from "./written";

/** One word of a language: how somebody asks for it at the stall, and what it is in Hebrew. */
export interface Word {
  id: string;
  word: string;
  /** What is said at the stall. The voice says the same (`voice.json`). */
  ask: string;
  /** What it is, in Hebrew. */
  means: string;
  /** Where its picture is in `goods.webp`: the column and the row. */
  at: [column: number, row: number];
  /** Words that may not stand beside it: a pine is a tree too, and so nobody could tell which one is meant. */
  never?: readonly string[];
  /** Words that only sound alike. They meet when both are known. */
  close?: readonly string[];
}
/** A language that one can learn here. Another one is another entry here with its voice, and no code. */
export interface Pack {
  /** Greets whoever chose it, and how the page that is pressed in the street greets too. */
  hello: string;
  words: readonly Word[];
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
const all = (name: string, texts: readonly string[]) =>
  Object.fromEntries(texts.map((t, i) => [`${name}-${i}`, t]));

export const english: Pack = {
  hello: "Hello!",
  words: [
    { id: "apple", word: "apple", ask: "An apple, please!", means: "תפוח", at: [0, 0] },
    { id: "milk", word: "milk", ask: "Some milk, please!", means: "חלב", at: [1, 0] },
    { id: "book", word: "book", ask: "A book, please!", means: "ספר", at: [2, 0] },
    { id: "hat", word: "hat", ask: "Where is my hat?", means: "כובע", at: [3, 0] },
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
  ],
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
