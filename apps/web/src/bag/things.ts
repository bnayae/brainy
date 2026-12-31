import apple from "./pictures/apple.webp";
import clover from "./pictures/clover.webp";
import milk from "./pictures/milk.webp";
import calcium from "./pictures/milk-calcium.webp";
import fat from "./pictures/milk-fat.webp";
import protein from "./pictures/milk-protein.webp";
import sugar from "./pictures/milk-sugar.webp";
import water from "./pictures/milk-water.webp";

/** What a thing is made of. */
export interface Inside {
  title: string;
  /** Out of how much. */
  per: string;
  parts: { share: string; name: string; picture: string }[];
  /** From where the numbers are. */
  source: { name: string; url: string };
  /** The place where one can go on with it. It is offered only when that place is in the app. */
  on: { to: string; name: string };
}
export interface Thing {
  /** One of it, and more of them. */
  one: string;
  many: string;
  picture: string;
  /** What it is good for, in one sentence. */
  about?: string;
  /** What it becomes, always the same. */
  becomes?: string;
  inside?: Inside;
}
export const things: Record<string, Thing> = {
  clover: {
    one: "זר תלתן",
    many: "זרי תלתן",
    picture: clover,
    about: "הפרה אוהבת תלתן. אחרי שהיא אוכלת, מקבלים ממנה כוס חלב.",
    becomes: "milk",
  },
  apple: {
    one: "תפוח",
    many: "תפוחים",
    picture: apple,
    about: "הפרה אוהבת גם תפוחים. אחרי שהיא אוכלת, מקבלים ממנה כוס חלב.",
    becomes: "milk",
  },
  milk: {
    one: "כוס חלב",
    many: "כוסות חלב",
    picture: milk,
    inside: {
      title: "מה יש בחלב?",
      per: "בכל 100 גרם",
      parts: [
        { share: "87%", name: "מים", picture: water },
        { share: "5%", name: "סוכר חלב", picture: sugar },
        { share: "3.5%", name: "שומן", picture: fat },
        { share: "3.5%", name: "חלבון", picture: protein },
        { share: "0.7%", name: "מינרלים, למשל סידן", picture: calcium },
      ],
      source: {
        name: "ארגון המזון והחקלאות של האו״ם",
        url: "https://www.fao.org/4/X5557E/x5557e0p.htm",
      },
      on: { to: "chemistry", name: "לרחוב הכימיה" },
    },
  },
};

export interface Area {
  title: string;
  /** What is found there, in this order, over and over. */
  order: readonly string[];
  /** Everything that belongs there, as the bag shows it: what was given for something else comes first. */
  all: readonly string[];
  /** Who gets something there, and what is told in the bag. */
  host: { to: string; name: string; before: string; after: string };
}
/** The areas where something is found, by the game that is played there. */
export const areas: Record<string, Area> = {
  "geometry-fields": {
    title: "השדות",
    order: ["clover", "clover", "apple"],
    all: ["milk", "clover", "apple"],
    host: {
      to: "לתת לפרה",
      name: "הפרה",
      before: "הפרה ליד הגדר אוהבת תלתן ותפוחים",
      after: "את החלב מקבלים מהפרה",
    },
  },
};
/** What an effort is called when something comes of it. */
export const efforts: Record<string, string> = {
  "other-way": "ניסית דרך אחרת, והיא עבדה.",
  "without-hint": "הפעם זה הלך בלי רמז.",
  "knows-why": "הסברת למה זה עובד.",
};
export const FIRST = "לפעמים מוצאים משהו כשמתאמצים. אף אחד לא יודע מראש מתי.";
