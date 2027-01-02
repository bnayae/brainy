import { joined, keyOf } from "./key";

/** A language that the whole app can be in. */
export interface Language {
  id: string;
  /** In its own words, whatever is chosen now. */
  name: string;
  dir: "rtl" | "ltr";
  /** Where most people speak it: the region of the phone, and its clock. Only a reason to ask once, never to decide. */
  regions: readonly string[];
  zones: readonly string[];
  /** The sign of division between two numbers, as it is taught there. */
  divide: string;
  /** How what is left over is written after the result, as it is taught there. */
  remainder: string;
  /** What the listening of the phone calls it, for the search by voice. */
  voice: string;
  /** One question in this language, for whoever may prefer it. */
  ask: string;
}
/** The texts of the code are in the first one. A new language is a line here and a folder in `languages/`. */
export const languages: readonly [Language, ...Language[]] = [
  {
    id: "he",
    name: "עברית",
    dir: "rtl",
    regions: ["IL"],
    zones: ["Asia/Jerusalem", "Asia/Tel_Aviv", "Israel"],
    divide: ":",
    remainder: "(#)",
    voice: "he-IL",
    ask: "באיזו שפה נוח לך?",
  },
  {
    id: "en",
    name: "English",
    dir: "ltr",
    regions: [],
    zones: [],
    divide: "÷",
    remainder: "R#",
    voice: "en-US",
    ask: "Which language do you prefer?",
  },
];
const KEPT = "brainy.language-of-app";
/** Who speaks none of the languages we have. */
const COMMON = "en";

/** What the device says about whoever holds it. Nothing of it is sent anywhere, and nothing is asked for. */
export interface Device {
  /** The languages of the phone or the browser, the most wanted first. */
  languages: readonly string[];
  zone?: string;
}
/**
 * Which language to open in, and which two to offer when the device isn't clear about it. The language of the device
 * decides. Only when something else on the device speaks for another one of ours, such as a phone in English whose clock
 * is in Israel, or a second language in its list, both are offered, once.
 */
export function guess(
  { languages: wanted, zone }: Device,
  all: readonly Language[] = languages,
): { id: string; offer?: [string, string] } {
  const tags = wanted.map((tag) => tag.toLowerCase().split(/[-_]/));
  // Older phones still write iw.
  const of = (tag?: string[]) => all.find((l) => l.id === (tag?.[0] === "iw" ? "he" : tag?.[0]));
  const first = tags.map(of).find(Boolean);
  const id = first?.id ?? all.find((l) => l.id === COMMON)?.id ?? (all[0] as Language).id;
  const other =
    tags.map(of).find((l) => l && l.id !== id) ??
    all.find(
      (l) =>
        l.id !== id &&
        ((zone && l.zones.includes(zone)) ||
          tags.some((t) => t.slice(1).some((part) => l.regions.includes(part.toUpperCase())))),
    );
  // A phone in Hebrew is a phone of somebody who reads Hebrew, also when English is second in its list, as it mostly is.
  return other && !(id === all[0]?.id && of(tags[0])) ? { id, offer: [id, other.id] } : { id };
}

/** The languages of this build. Until all of a language is translated it isn't among them (VITE_LANGUAGES). */
const has = (import.meta.env?.VITE_LANGUAGES ?? "he,en").split(",");
export const offered = languages.filter((l) => has.includes(l.id));

const kept = () => {
  try {
    return localStorage.getItem(KEPT);
  } catch {
    return null;
  }
};
const found =
  offered.length > 1 && typeof navigator !== "undefined"
    ? guess(
        { languages: navigator.languages, zone: Intl.DateTimeFormat().resolvedOptions().timeZone },
        offered,
      )
    : { id: languages[0].id };
const chosen = offered.find((l) => l.id === kept());

/** What the app is in now. It doesn't change while the app is open: another choice opens the same place again. */
export const now: Language = chosen ?? (offered.find((l) => l.id === found.id) as Language);
export const language = now.id;
export const dir = now.dir;
export const divide = now.divide;
/** 13 : 4 = 3 (1), and elsewhere 13 ÷ 4 = 3 R1. */
export const remains = (left: number) => now.remainder.replace("#", String(left));
/** The two languages to ask about, when nobody chose yet and the device isn't clear. */
export const offer = chosen
  ? undefined
  : found.offer?.map((id) => offered.find((l) => l.id === id) as Language);

/**
 * Where on the screen the question is while it is up: how far down it goes, and from where to where across, all from 0
 * to 1. The words of the world stay under it, because nobody reads two texts that lie on each other.
 */
export const asking = { down: 0, from: 0, to: 0 };

/** Keeps the answer, so that it isn't asked again. Another language than now opens the same place in it. */
export function choose(id: string) {
  localStorage.setItem(KEPT, id);
  if (id !== language) location.reload();
}

// ---- The texts

export const source = language === languages[0].id;
const texts = new Map<string, string>();
const plain = new Map<string, string>();

/** Chooses the words that go with a number: `{0, plural, one {# apple} other {# apples}}`. */
const rules = source ? undefined : new Intl.PluralRules(language);
/** "To The Forge" is "To the Forge": the small word of a name is large only where a line begins with it. */
const inLine = (value: unknown, before: string) =>
  /[\p{L},] $/u.test(before) ? String(value).replace(/^The (?=\p{L})/u, "the ") : String(value);
const MANY = /\{(\d+), plural, ((?:\s*(?:=\d+|\w+) \{[^{}]*\})+)\s*\}/g;
export function fill(text: string, values: readonly unknown[], by = rules): string {
  return text
    .replace(MANY, (_, i, ways: string) => {
      const n = Number(values[i]);
      const all = Object.fromEntries([...ways.matchAll(/(=\d+|\w+) \{([^{}]*)\}/g)].map((m) => [m[1], m[2]]));
      const way = all[`=${n}`] ?? all[by?.select(n) ?? "other"] ?? all.other ?? "";
      return way.replaceAll("#", String(values[i]));
    })
    .replace(/\{(\d+)\}/g, (_, i, at: number, all: string) => inLine(values[i], all.slice(0, at)));
}

/**
 * A text in the chosen language. Nobody writes this by hand: the texts stay in Hebrew where they are used, and the build
 * puts this around each of them (apps/web/texts.ts). `place` is only there where the same Hebrew is said in two ways.
 */
export function text(said: string, place?: string): string {
  if (source) return said;
  const was = plain.get(said);
  if (was !== undefined && !place) return was;
  const is = texts.get(keyOf(said) + (place ?? "")) ?? said;
  if (!place) plain.set(said, is);
  return is;
}
export function filled(place?: string) {
  return (pieces: TemplateStringsArray, ...values: unknown[]): string =>
    source
      ? pieces.reduce((all, p, i) => all + String(values[i - 1]) + p)
      : fill(text(joined(pieces), place), values);
}
const own = filled();

export { own as words };

/**
 * A line that is put together from pieces, such as "one column" and "too many", begins with a large letter where the
 * language has them. Hebrew has none.
 */
export const sentence = (line: string): string =>
  source ? line : line.replace(/(?:^|[.?!] )(?:✓ )?\p{Ll}(?=\p{Ll})/gu, (a) => a.toLocaleUpperCase(language));

const came = new Map<string, Promise<void>>();
/** Which files of the app have texts of their own, and what of the code comes with each. What the app opens with says so. */
const files = () => {
  const [code = "", ...rows] = texts.get("")?.split("\n") ?? [];
  const all = code.split(" ");
  return new Map(rows.map((row) => row.split(" ")).map(([name, ...of]) => [name, of.map((i) => all[+i])]));
};
/**
 * The code is asked for together with its texts, or on a slow net it would stand in line once more behind the pictures of
 * the place, after the texts have come.
 */
const fetchAhead = (name: string) => {
  for (const file of files().get(name) ?? []) {
    const link = document.createElement("link");
    link.rel = "modulepreload";
    link.href = `./assets/${file}`;
    document.head.append(link);
  }
};
/** Brings the texts of one file of the app, such as a street. In Hebrew there is nothing to bring. */
export function textsOf(name: string): Promise<void> | undefined {
  if (source || (name !== "opening" && !files().has(name))) return;
  const now = came.get(name);
  if (now) return now;
  fetchAhead(name);
  const comes = fetch(`./texts/${language}/${name}.json`)
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(`${name}: ${r.status}`))))
    .then((all: Record<string, string>) => {
      for (const k in all) texts.set(k, all[k] as string);
    });
  came.set(name, comes);
  // Without a net it is asked for again the next time, as the code itself is.
  comes.catch(() => came.delete(name));
  return comes;
}
/** Opens another file of the app, and its texts before it: whatever it says is read while it opens. */
export const withTexts = <T>(name: string, open: () => Promise<T>): Promise<T> =>
  textsOf(name)?.then(open) ?? open();

/**
 * What the app opens with. The build has the first file of the app wait for it before anything in it is read, so that a name
 * that is written once, at the top of a file, is right too (apps/web/texts.ts). An `await` here would do the same, and cut
 * the whole app into 27 files more.
 */
if (!source) Object.assign(globalThis, { brainyTexts: textsOf("opening")?.catch(() => {}) });

/** What is made for some languages only, such as a street where one learns one of them. Without a list it is for all. */
export interface Fits {
  languages?: readonly string[];
}
export const fits = (it: Fits | undefined, id: string = language): boolean =>
  it?.languages?.includes(id) ?? true;
