import type { FOUR, Journey } from "../logic";

type Letter = (typeof FOUR)[number];
/** What each letter is: the name of the material, and what it is made of. */
export const BASES: Readonly<Record<Letter, { name: string; formula: string }>> = {
  A: { name: "אדנין", formula: "C5H5N5" },
  T: { name: "תימין", formula: "C5H6N2O2" },
  G: { name: "גואנין", formula: "C5H5N5O" },
  C: { name: "ציטוזין", formula: "C4H5N3O" },
};
const FITS: Readonly<Record<Letter, Letter>> = { A: "T", T: "A", G: "C", C: "G" };
export const LEADS = { eyes: "העיניים", skin: "העור", hair: "השיער" } as const;

const HINTS = {
  cell: ["כל הגוף בנוי מתאים", "כמעט בכל תא יש גרעין", "ה-DNA שמור בתוך הגרעין"],
  pairs: ["כרומוזום הוא חבילה של DNA", "השניים שבזוג דומים מאוד, ולא זהים", "לכל זוג יש אורך משלו"],
  opened: ["הסליל כרוך סביב כדורים קטנים", "הכדורים הם חלבונים", "כך הכול נכנס לגרעין קטן"],
  letters: ["כל אות היא חומר אחר", "A תמיד מול T, ו-G תמיד מול C", "יש כ-3 מיליארד זוגות כאלה"],
} as const;

/** What is said now, and under it what one does next or what there is to know about it. `meant`: the chromosome one stands at. */
export function cellWords({ state, task }: Journey, meant: number): { name: string; text: string } {
  const { depth, chosen, read, hints } = state;
  const help = HINTS[depth][hints - 1];
  if (depth === "cell") return { name: "מה יש בתוך תא?", text: help ?? "נכנסים אל הגרעין" };
  if (depth === "pairs") {
    const one = task.chromosomes[meant];
    return {
      name: "46 כרומוזומים, ב-23 זוגות",
      text: help ?? (one ? `ב-${one.number} יש אות של ${LEADS[one.leads]}` : "בוחרים כרומוזום, ונכנסים"),
    };
  }
  if (depth === "opened")
    return { name: "כרומוזום הוא סליל מקופל", text: help ?? "בתא אחד יש כמעט 2 מטר של DNA" };
  const now = read.at(-1);
  if (!now) return { name: "4 אותיות, וזה הכול", text: help ?? "עומדים על אות וקוראים אותה" };
  return {
    name: `${now} היא ${BASES[now].name}, תמיד מול ${FITS[now]}`,
    text: help ?? (chosen ? `מכאן נכנסים אל האות של ${LEADS[chosen.leads]}` : ""),
  };
}
