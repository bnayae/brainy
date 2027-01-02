import { done, type Feat, feats } from "./done";
import { midst } from "./midst";
import { mixed } from "./rounds";
import { seen, type Turn, turns, type Whose } from "./seen";
import type { Line } from "./tenses";

/**
 * How a verb says when: again and again, in the midst of it now, done and over, done and one sees it now, in the midst of
 * it when something else happened, and soon. One learns each of them at a station of its own, and the newspaper mixes them.
 */
export const forms = ["is", "did", "every", "has", "was", "going"] as const;
export type Form = (typeof forms)[number];
/** Everybody has these in the newspaper. The others come once one has been at their station. */
const FIRST: readonly Form[] = ["is", "did", "every"];
const LEARNED: Partial<Record<Form, string>> = { going: "thrice", was: "bell", has: "done" };
/** The ones that one may use now. `many`: how much was found at a station. */
export const known = (many: (station: string) => number): readonly Form[] =>
  forms.filter((f) => FIRST.includes(f) || many(LEARNED[f] as string) > 0);

/** What a photograph shows. `when` is written on it, `every` is three pages of a calendar. */
export interface Photo {
  when: "now" | "past" | "soon" | "every";
  state: "before" | "midst" | "after";
  /** The bell rings in it. */
  bell: boolean;
}
export const photos: Record<Form, Photo> = {
  is: { when: "now", state: "midst", bell: false },
  has: { when: "now", state: "after", bell: false },
  did: { when: "past", state: "after", bell: false },
  was: { when: "past", state: "midst", bell: true },
  every: { when: "every", state: "midst", bell: false },
  going: { when: "soon", state: "before", bell: false },
};
/** One picture of the newspaper: what happens, who does it, and how its verb says when. */
export interface Story {
  id: string;
  turn: Turn;
  who: Whose;
  form: Form;
}
const people: readonly Whose[] = ["she", "he", "they"];
/** Whether there is such a sentence: nobody says "it has rained" here. */
export const told = (turn: Turn, form: Form) => form !== "has" || (feats as readonly string[]).includes(turn);
export const story = (turn: Turn, who: Whose, form: Form): Story => ({
  id: `${form}-${turn}`,
  turn,
  who: turn === "rain" ? "it" : who === "it" ? "she" : who,
  form,
});
/** All that the newspaper can tell of, with these ways to say when. */
export const stories = (may: readonly Form[] = forms): readonly Story[] =>
  may.flatMap((form) =>
    turns
      .filter((turn) => told(turn, form))
      .flatMap((turn) => (turn === "rain" ? (["it"] as const) : people).map((who) => story(turn, who, form))),
  );

/**
 * Whether what this form says is true of that picture. This is what makes one of the choices the only right one.
 * `yesterday`: the word stands in the sentence, and then nobody says "has" there.
 */
export function fits(form: Form, { when, state }: Photo, yesterday = false): boolean {
  if (when === "every") return form === "every";
  switch (form) {
    case "is":
      return when === "now" && state === "midst";
    case "has":
      return state === "after" && !yesterday;
    case "did":
      // It is over, and that is true as well of what one sees now.
      return state === "after" || when === "past";
    case "was":
      // "She was painting yesterday" can be said of a finished wall too, and "she painted when the bell rang" can be said.
      return when === "past";
    case "going":
      return when === "soon";
    default:
      return false;
  }
}

const NAMES = { she: "She", he: "He", they: "They", it: "It" } as const;
const WHAT: Record<Turn, string> = {
  spill: " the milk",
  plant: " a flower",
  eat: " the cake",
  open: " the box",
  write: " a letter",
  paint: " the wall",
  rain: "",
};
const RANG = " when the bell rang";
/** The verb alone: "are eating", "ate", "eats". */
export function verb({ turn, who, form }: Omit<Story, "id">): string {
  switch (form) {
    case "is":
      return seen.form(turn, who, "now");
    case "did":
      return seen.form(turn, who, "past");
    case "going":
      return seen.form(turn, who, "soon");
    case "has":
      return `${who === "they" ? "have" : "has"} ${done.form(turn as Feat)}`;
    case "was":
      return seen.form(turn, who, "now").replace(/^\w+/, who === "they" ? "were" : "was");
    default:
      return who === "they" ? turn : `${turn}s`;
  }
}
/** What is the same in all of them, and what says when: the little word and the end of the verb, or another word altogether. */
function marked(of: Omit<Story, "id">): string {
  const text = verb(of);
  if (of.form === "every") return of.who === "they" ? `{${text}}` : `${of.turn}{s}`;
  const [, be, stem] = text.match(/^(is|are|was|were) (.+)ing$/) ?? [];
  if (be && of.form !== "going") return `{${be}} ${stem}{ing}`;
  if (of.form === "going") return text.replace(/^(.+ going to) /, "{$1} ");
  return `{${text}}`;
}
/** The whole sentence as it is printed, and its clip. The voice says the same. */
export function line(of: Omit<Story, "id">): Line {
  const { turn, who, form } = of;
  if (form === "is") return seen.line(turn, who, "now");
  if (form === "did") return seen.line(turn, who, "past");
  if (form === "going") return seen.line(turn, who, "soon");
  const more = form === "was" ? RANG.replace("rang", "{rang}") : form === "every" ? " {every day}" : "";
  const clip =
    form === "every"
      ? `every-${turn}-${who}`
      : form === "has"
        ? `has-${turn}${done.who(turn as Feat) === who ? "" : `-${who}`}`
        : `midst-${turn}${midst.who(turn) === who ? "" : `-${who}`}`;
  return { text: `${NAMES[who]} ${marked(of)}${WHAT[turn]}${more}.`, clip };
}
/** All that may be said about these pictures. */
export const clipsOf = (all: readonly Story[], may: readonly Form[]): readonly string[] =>
  all.flatMap((of) => may.filter((f) => told(of.turn, f)).map((form) => line({ ...of, form }).clip));

/** In Hebrew, who does what and when. */
export function means({ turn, who, form }: Omit<Story, "id">): string {
  const was = seen.means(turn, who, "past");
  if (form === "did") return `אתמול ${was}`;
  if (form === "going") return `עוד מעט ${seen.means(turn, who, "soon")}`;
  if (form === "is") return `${seen.means(turn, who, "now")} עכשיו`;
  if (form === "every") return `${seen.means(turn, who, "now")} כל יום`;
  if (form === "has") return `${was}, ו${done.now(turn as Feat)}`;
  return `${was}, ובאמצע צלצל הפעמון`;
}

/** What is asked about one picture: its sentence with a gap, and what one may put there, from left to right. */
export interface Asked {
  story: Story;
  /** "They {_} the cake." */
  text: string;
  /** "yesterday" stands in it, because one of the others would be right without it. */
  yesterday: boolean;
  choices: readonly Form[];
  right: number;
}
/** What is close to each, for whoever knows both: there one has to look closely. */
const CLOSE: Record<Form, readonly Form[]> = {
  is: ["was", "has", "going"],
  did: ["has", "is"],
  every: ["is", "did"],
  has: ["is", "going"],
  was: ["is"],
  going: ["is", "every"],
};
export function ask(
  of: Story,
  may: readonly Form[],
  { knows = () => false, random = Math.random }: { knows?: (f: Form) => boolean; random?: () => number } = {},
): Asked {
  const { turn, who, form } = of;
  const photo = photos[form];
  // Only whoever knows both well meets "ate yesterday" beside "has eaten": there one word tells them apart.
  const yesterday =
    form === "did" && may.includes("has") && told(turn, "has") && knows("did") && knows("has");
  const others = mixed(
    may.filter((f) => f !== form && told(turn, f) && !fits(f, photo, yesterday)),
    random,
  );
  // Once one knows two that are close to each other they meet.
  const close = CLOSE[form].find((f) => others.includes(f) && knows(f) && knows(form));
  if (close) others.unshift(...others.splice(others.indexOf(close), 1));
  const choices = mixed([form, ...others.slice(0, 2)], random);
  // Without "every day" one could say of its calendar that they ate, or that they are eating.
  const more = photo.bell ? RANG : yesterday ? " yesterday" : form === "every" ? " every day" : "";
  return {
    story: of,
    text: `${NAMES[who]} {_}${WHAT[turn]}${more}.`,
    yesterday,
    choices,
    right: choices.indexOf(form),
  };
}

/** So many pictures are in one newspaper. */
export const PAGES = 4;
/**
 * A newspaper: each picture tells of another thing, she, he and they take turns, and what one knows least comes first. No
 * two pictures one after the other say when in the same way. `last`: the first picture of the one before.
 */
export function issue(
  may: readonly Form[],
  {
    count,
    last = null,
    random = Math.random,
  }: { count: (f: Form) => number; last?: string | null; random?: () => number },
): readonly Story[] {
  const order = mixed(may, random).sort((a, b) => count(a) - count(b));
  // With only three of them one comes twice, but never at once.
  const all = [...order, ...order].slice(0, PAGES);
  const things = mixed(turns, random);
  const ones = mixed(people, random);
  const list = all.map((form, i) => {
    const at = things.findIndex((t) => told(t, form) && (i || `${form}-${t}` !== last));
    const [turn] = things.splice(at, 1) as [Turn];
    return story(turn, ones[i % ones.length] as Whose, form);
  });
  return list;
}
/**
 * Another picture of the same newspaper to look at, told in another time than it will be asked about, and not in the one
 * that is right in one's own. So nothing of what is still to come is given away.
 */
export function another(all: readonly Story[], on: number, may: readonly Form[], turn = 0): Story {
  const own = all[on] as Story;
  const list = all.flatMap((s, i) =>
    i === on
      ? []
      : may
          .filter((f) => f !== own.form && f !== s.form && told(s.turn, f))
          .map((f) => story(s.turn, s.who, f)),
  );
  return list[(turn * 3) % list.length] as Story;
}
/** The same thing told in a way that one learns sooner, and that isn't beside it in the newspaper. */
export function simpler(of: Story, all: readonly Story[]): Story | null {
  const at = forms.indexOf(of.form);
  const to = forms.find((f, i) => i < at && !all.some((s) => s.form === f));
  const plain = to ?? (of.form === "is" ? null : "is");
  return plain && story(of.turn, of.who, plain);
}

const key = (language: string) => `brainy.news.${language}`;
const kept = (language: string): [number: number, first: string] => {
  try {
    const [n, id] = JSON.parse(localStorage.getItem(key(language)) ?? "[]") as [number?, string?];
    return [Number.isInteger(n) ? (n as number) : 0, id ?? ""];
  } catch {
    return [0, ""];
  }
};
/** With what the newspaper before began. */
export const first = (language: string): string => kept(language)[1];
/** The number of a new newspaper, which begins with this picture. It is kept on the device. */
export function counted(language: string, id: string): number {
  const number = kept(language)[0] + 1;
  try {
    localStorage.setItem(key(language), JSON.stringify([number, id]));
  } catch {
    // It holds until the street is left.
  }
  return number;
}
