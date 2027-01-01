/**
 * What there is to know about a country after it was found. Another country is another entry here, and no code: its flag is
 * drawn in flags.ts, and where things are in its paintings is said here. Every fact says where it was read.
 */
/** `over`: its name stands above it, where something else is under it. */
type Spot = [x: number, y: number, over?: true];
interface Told {
  title: string;
  text: string;
  source: string;
}
/** Something in the painting that people there are proud of. Where it is: x from the middle of the picture, and y from its top. */
export interface Proud extends Told {
  id: string;
  /** The word beside it. */
  name: string;
  up: Spot;
  wide: Spot;
}
/** A moment of its history. */
export interface Moment extends Told {
  id: string;
  /** When, as one says it. */
  when: string;
  name: string;
  /** The number that is tied into its cord, as the Inca tied numbers. */
  knots: number;
}
export interface Journey {
  /** Where the capital is on the map, and where its name stands: on that side of it. */
  capital: Told & { name: string; at: [lon: number, lat: number]; side: "left" | "right" };
  /** How many people live there, in millions, and when they were counted. */
  people: { millions: number; year: number; source: string };
  proud: readonly Proud[];
  history: readonly Moment[];
}

/** Next to whom one measures: how many people live in Israel, in millions. Read here: Israel's Central Bureau of Statistics. */
export const HOME = {
  millions: 10.3,
  year: 2026,
  source:
    "https://www.timesofisrael.com/ahead-of-rosh-hashanah-israel-population-is-at-10305000-up-1-2-over-last-year/",
};

export const journeys: Readonly<Record<string, Journey>> = {
  PE: {
    capital: {
      name: "לימה",
      at: [-77.04, -12.05],
      side: "left",
      title: "לימה היא עיר הבירה",
      text: "היא על חוף האוקיינוס השקט.",
      source: "https://www.newworldencyclopedia.org/entry/Lima,_Peru",
    },
    people: {
      millions: 34.2,
      year: 2025,
      source:
        "https://andina.pe/agencia/noticia-poblacion-total-del-peru-se-eleva-a-34-millones-157-mil-732-habitantes-informa-inei-1077241.aspx",
    },
    proud: [
      {
        id: "cloth",
        name: "אריגים",
        title: "אורגים כמו לפני מאות שנים",
        text: "באי טקילה כולם אורגים: נשים וגברים, צעירים ומבוגרים.",
        source: "https://ich.unesco.org/en/RL/taquile-and-its-textile-art-00166",
        up: [82, 447],
        wide: [252, 236, true],
      },
      {
        id: "potatoes",
        name: "תפוחי אדמה",
        title: "אלפי סוגים של תפוחי אדמה",
        text: "בהרי האנדים מגדלים יותר מ־4,000 סוגים, בהרבה צבעים וצורות.",
        source: "https://cipotato.org/potato/native-potato-varieties/",
        up: [-106, 462, true],
        wide: [-296, 240, true],
      },
      {
        id: "alpaca",
        name: "אלפקות",
        title: "צמר של אלפקות",
        text: "פרו מייצרת יותר צמר אלפקה מכל ארץ אחרת בעולם.",
        source:
          "https://peru.info/en-us/foreign-trade/news/7/32/peru-is-the-world-s-leading-producer-of-alpaca-fiber",
        up: [26, 420],
        wide: [186, 236],
      },
    ],
    // The cords hang as the years go: who reads from the right begins with the oldest.
    history: [
      {
        id: "inca",
        when: "לפני 600 שנה",
        name: "האינקה",
        knots: 600,
        title: "ממלכת האינקה",
        text: "מהעיר קוסקו צמחה ממלכה ענקית. מספרים זכרו בה בקשרים על חוטים.",
        source: "https://smarthistory.org/?p=62478",
      },
      {
        id: "spain",
        when: "1532",
        name: "הספרדים",
        knots: 1532,
        title: "הספרדים באים, 1532",
        text: "הם שבו את מלך האינקה, כבשו את הממלכה, ופרו נהייתה מושבה של ספרד.",
        source: "https://www.worldhistory.org/article/915/pizarro--the-fall-of-the-inca-empire/",
      },
      {
        id: "free",
        when: "1824",
        name: "עצמאות",
        knots: 1824,
        title: "קרב איאקוצ'ו, 1824",
        text: "צבא העצמאות ניצח את צבא ספרד, ופרו הפסיקה להיות מושבה שלה.",
        source: "https://www.ebsco.com/research-starters/military-history-and-science/battle-ayacucho",
      },
    ],
  },
};

/** One figure for every ten million, and a part of one for what is over. Less than half a million over is nobody. */
export function peopleOf(millions: number): number[] {
  const tenths = Math.max(1, Math.round(millions));
  const full = Math.floor(tenths / 10);
  const over = (tenths % 10) / 10;
  return [...Array<number>(full).fill(1), ...(over ? [over] : [])];
}
/** The most places that a number on a cord has. */
export const KNOTS = 4;
/** How many knots are in every place of a cord, from the top: thousands, hundreds, tens and ones. */
export const knotsOf = (n: number): number[] => [...String(n)].map(Number);
