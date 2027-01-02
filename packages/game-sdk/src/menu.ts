/** One choice in the menu. A game and the app say what there is to choose, and `Menu` in packages/ui draws it. */
export interface MenuItem {
  /** Its own among the choices next to it. */
  id: string;
  name: string;
  /** What it does, in a few words. */
  note?: string;
  /** Chosen now. */
  on?: boolean;
  /** Other words that people use for it, so that a search finds it. */
  words?: string[];
  /** The address of a small picture, such as the face of a character. */
  picture?: string;
  /** What is lost when it is chosen, such as a round in the middle. A choice by voice then always waits for a yes. */
  loses?: string;
  pick?(): void;
  /** A choice inside this one. Then it isn't picked by itself. */
  more?: { ask: string; items: MenuItem[] };
}

/** What a sign of the menu is about: first one chooses what to change, and only then its choices are shown. */
export interface MenuTopic {
  /** Also the name of its drawing and its paint. */
  id: "learn" | "mine" | "share" | "bag" | "place" | "character" | "sound" | "look" | "language" | "tips";
  name: string;
  /** The question that its choices answer. */
  ask: string;
  words?: string[];
  items: MenuItem[];
  /** Has no sign of its own, and only the search finds its choices. */
  hidden?: boolean;
  /** A line under the choices, such as why one of them is missing. */
  note?: string;
}

/** A choice that can be picked, and the way to it. */
export interface MenuHit {
  topic: MenuTopic;
  /** The choice that it is inside of. */
  within?: MenuItem;
  item: MenuItem;
  /** From 0 to 1: how well it answers what was looked for. */
  score: number;
}

/** What is chosen in a topic now, in words. */
export function chosenIn(topic: MenuTopic): string {
  const on = topic.items.find((i) => i.on);
  const deep = on?.more?.items.find((i) => i.on);
  return on ? (deep ? `${on.name}, ${deep.name}` : on.name) : "";
}

// ---- Search

const FINALS: Record<string, string> = { ך: "כ", ם: "מ", ן: "נ", ף: "פ", ץ: "צ" };
/** What a Hebrew keyboard gives in the place of each English key, for whoever forgot to switch. */
const KEYS: Record<string, string> = Object.fromEntries(
  [..."ertyuiopasdfghjkl;zxcvbnm,."].map((key, i) => [key, [..."קראטוןםפשדגכעיחלךףזסבהנמצתץ"][i] as string]),
);

/** Words as they are compared: no vowel signs, no marks, small letters, and no letters of the end of a word. */
const wordsOf = (text: string): string[] =>
  text
    .normalize("NFKD")
    .replace(/[\u0300-\u036f\u0591-\u05c7'"׳״`’”]/g, "")
    .toLowerCase()
    .replace(/[ךםןףץ]/g, (c) => FINALS[c] as string)
    .split(/[^\p{L}\p{N}]+/u)
    .filter(Boolean);

/** Words that say nothing about what is looked for. */
const EMPTY = new Set(
  wordsOf(
    "אני אנחנו רוצה רוצים את של לי לנו עם על זה זאת אפשר בבקשה שיהיה שתהיה תהיה יהיה להיות תן תני בוא בואו נא " +
      "איך איפה מה יש אל או גם רק עכשיו היום פה כאן לשים תשים תשימי שים לשנות תשנה תשני להחליף תחליף תחליפי " +
      "לעבור תעביר תעבירי נעבור ללכת לך לכי נלך קח קחי אותי לפתוח תפתח תפתחי לבחור לראות להראות תראה תראי " +
      "the a to i want please of me my with show set change go open",
  ),
);

const LITTLE = 2;
const UNKNOWN = 0.3;
/** The letters that stand before a word in Hebrew: the, in, to, from, and, that, as. */
const BEFORE = /^(וה|שה|מה|כשה|ל|ב|ה|ו|מ|ש|כ)(?=..)/;

/** How many letters are different: one that is wrong, missing, too many, or two that changed places. */
export function distance(a: string, b: string, most: number): number {
  if (Math.abs(a.length - b.length) > most) return most + 1;
  let before: number[] = [];
  let last = Array.from({ length: b.length + 1 }, (_, j) => j);
  for (let i = 1; i <= a.length; i++) {
    const now = [i];
    for (let j = 1; j <= b.length; j++) {
      const same = a[i - 1] === b[j - 1];
      let d = Math.min(
        (last[j] as number) + 1,
        (now[j - 1] as number) + 1,
        (last[j - 1] as number) + (same ? 0 : 1),
      );
      if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1])
        d = Math.min(d, (before[j - 2] as number) + 1);
      now.push(d);
    }
    before = last;
    last = now;
  }
  return last[b.length] as number;
}

/** From 0 to 1: how well one word that was typed answers one word of a choice. */
function near(typed: string, word: string): number {
  if (typed === word) return 1;
  if (typed.length >= LITTLE && word.startsWith(typed)) return 0.75 + (0.2 * typed.length) / word.length;
  if (typed.length > LITTLE && word.length > LITTLE) {
    if (typed.startsWith(word) || word.includes(typed)) return 0.7;
    // In a short word one other letter is another word.
    if (Math.min(typed.length, word.length) < 4) return 0;
    const most = Math.min(typed.length, word.length) >= 6 ? 2 : 1;
    const d = distance(typed, word, most);
    if (d <= most) return 0.72 - 0.17 * d;
    // The start of a word, with a mistake in it.
    if (
      typed.length >= 4 &&
      word.length > typed.length &&
      distance(typed, word.slice(0, typed.length), 1) <= 1
    )
      return 0.5;
  }
  return 0;
}
const forms = (word: string) => {
  const bare = word.replace(BEFORE, "");
  return bare === word ? [word] : [word, bare];
};
const best = (typed: string[], words: string[]) =>
  Math.max(
    0,
    ...typed.flatMap((t, i) => words.flatMap((w) => forms(w).map((f) => near(t, f) * (i ? 0.95 : 1)))),
  );

/** Every choice that can be picked, in the order of the menu. */
export function choicesOf(topics: readonly MenuTopic[]): Omit<MenuHit, "score">[] {
  return topics.flatMap((topic) =>
    topic.items.flatMap((item) =>
      item.more ? item.more.items.map((deep) => ({ topic, within: item, item: deep })) : [{ topic, item }],
    ),
  );
}

/**
 * Finds choices by a word, by the start of one or by a whole sentence, and forgives mistakes. The best comes first. It
 * runs on the device, with nothing but these rules, so it also works with no internet.
 */
export function search(topics: readonly MenuTopic[], text: string): MenuHit[] {
  const latin = /^[^\u05d0-\u05ea]*[a-z;,.][^\u05d0-\u05ea]*$/i.test(text);
  const found = find(topics, text);
  if (found.length || !latin) return found;
  return find(topics, [...text.toLowerCase()].map((c) => KEYS[c] ?? c).join(""));
}
function find(topics: readonly MenuTopic[], text: string): MenuHit[] {
  const all = wordsOf(text);
  const meant = all.filter((w) => !EMPTY.has(w));
  const typed = meant.length ? meant : all;
  if (!typed.length) return [];
  const rows = choicesOf(topics).map((choice) => {
    const { topic, within, item } = choice;
    const own = wordsOf([item.name, ...(item.words ?? [])].join(" "));
    const about = wordsOf([within?.name, ...(within?.words ?? []), item.note].join(" "));
    const group = wordsOf([topic.name, ...(topic.words ?? [])].join(" "));
    const each = typed.map((word) => {
      const t = forms(word);
      const mine = best(t, own);
      return { mine, all: Math.max(mine, best(t, about) * 0.8, best(t, group) * 0.7) };
    });
    const whole = wordsOf(item.name).join(" ") === typed.join(" ");
    return { choice, each, whole };
  });
  // A word that is known nowhere, as in a whole sentence, says little against a choice that the other words fit.
  const weigh = typed.map((_, i) => (rows.some((r) => r.each[i]?.all) ? 1 : UNKNOWN));
  const total = weigh.reduce((sum, w) => sum + w, 0);
  const hits = rows.map(({ choice, each, whole }, at) => {
    const sum = each.reduce((s, e, i) => s + e.all * (weigh[i] as number), 0) / total;
    // Only the topic fits, and none of its own words.
    const own = each.some((e) => e.mine) ? 1 : 0.9;
    return { ...choice, at, score: Math.min(1, sum * own + (whole ? 0.05 : 0)) };
  });
  const top = Math.max(...hits.map((h) => h.score));
  // Words that aren't known may be around the one that is, but something has to be there.
  return hits
    .filter((h) => h.score >= Math.max(0.3, top * 0.6))
    .sort((a, b) => b.score - a.score || a.at - b.at)
    .map(({ at, ...hit }) => hit);
}

/** The one choice that was surely meant, or null when it isn't clear. For a sentence that was said. */
export function meantBy(topics: readonly MenuTopic[], text: string): MenuHit | null {
  const [first, second] = search(topics, text);
  if (!first || first.score < 0.6) return null;
  return second && first.score - second.score < 0.1 ? null : first;
}
