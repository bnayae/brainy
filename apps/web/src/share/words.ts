import { source } from "@brainy/language";
import { titles } from "@brainy/world/town/places";
import type { Moment } from "../path/path";
import { skillBy, type Told } from "../path/steps";
import { site, store } from "./links";

/** What stands on a picture: two lines of a title, the second one in gold, and what was found out. */
export interface Says {
  first: string;
  second: string;
  more: string[];
}
/** "הכיכר" is where, and "בכיכר" is in it. */
const inside = (place: string) =>
  place === "mirrors" ? "באולם המראות" : `ב${(titles[place] ?? "").replace(/^ה(?=[א-ת])/, "")}`;

export function saysOf(place: string, moment: Moment | undefined): Says {
  if (!moment) return { first: "עכשיו אני", second: `${inside(place)}!`, more: [] };
  const skill = skillBy((moment.lit[0] ?? moment.skills.at(-1)) as string);
  return {
    first: "הצלחתי",
    second: `${inside(place)}!`,
    more: skill ? [`גיליתי: ${skill.name}.`] : [],
  };
}
export const mountainSays = (all: readonly Told[]): Says => {
  const last = all.at(-1);
  if (!last) return { first: "ההר שלי", second: "מתחיל כאן!", more: [] };
  return {
    first: "ההר שלי",
    second: "גדל!",
    more: [
      all.length === 1 ? "דבר אחד חדש שכבר הבנתי." : `${all.length} דברים חדשים שכבר הבנתי.`,
      `והאחרון: ${last.name}.`,
    ],
  };
};
/** What goes along with the picture, in words that were written ahead. */
export const textOf = (title: string) =>
  [title, store && `לאנדרואיד: ${store}`, site && `לכל דפדפן: ${site}`].filter(Boolean).join("\n");

const ONES = ["", "אחת", "שתיים", "שלוש", "ארבע", "חמש", "שש", "שבע", "שמונה", "תשע"];
const TEENS = [
  "עשר",
  "אחת עשרה",
  "שתים עשרה",
  "שלוש עשרה",
  "ארבע עשרה",
  "חמש עשרה",
  "שש עשרה",
  "שבע עשרה",
  "שמונה עשרה",
  "תשע עשרה",
];
const TENS = ["", "", "עשרים", "שלושים", "ארבעים", "חמישים", "שישים", "שבעים", "שמונים", "תשעים"];
const HUNDREDS = ["", "מאה", "מאתיים", ...ONES.slice(3).map((n) => `${n} מאות`)];
const THOUSANDS = [
  "",
  "אלף",
  "אלפיים",
  "שלושת אלפים",
  "ארבעת אלפים",
  "חמשת אלפים",
  "ששת אלפים",
  "שבעת אלפים",
  "שמונת אלפים",
  "תשעת אלפים",
];
/** A number of four digits in words, for whoever reads them well. */
export function inWords(n: number): string {
  const [th, h, t, o] = [...`${n}`].map(Number) as [number, number, number, number];
  // Only Hebrew says "and" before the last of them. Others tie the tens to the ones: twenty-five.
  if (!source) return [THOUSANDS[th], HUNDREDS[h], t === 1 ? TEENS[o] : `${TENS[t]}-${ONES[o]}`].join(" ");
  const all = [THOUSANDS[th], HUNDREDS[h], ...(t === 1 ? [TEENS[o]] : [TENS[t], ONES[o]])].filter(
    Boolean,
  ) as string[];
  const last = all.pop() as string;
  return all.length ? `${all.join(" ")} ו${last}` : last;
}
/** Without a zero in it, so that every word of it says a digit. */
export const askNumber = (random = Math.random) =>
  Number([1, 2, 3, 4].map(() => 1 + Math.floor(random() * 9)).join(""));
