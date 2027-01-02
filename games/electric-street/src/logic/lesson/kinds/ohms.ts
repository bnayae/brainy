import { amps, type Board, cells, LETTERS, type Leaf, lamp, run, swap, type Tree } from "../board";
import type { Dice } from "../dice";
import type { KindOf } from "../exercise";

/** How much harder it is to get through, beside copper of the same size. Iron: about six times. */
const HARD: Readonly<Record<string, number>> = { נחושת: 1, ברזל: 6 };
/**
 * A wire so thin and long that it holds the current back. Twice as long holds back twice as much, and two wires side
 * by side let twice as much through as one.
 */
const thin = (id: string, long: number, strands: number, of?: string): Leaf => ({
  id,
  kind: "resistor",
  as: "thin",
  long,
  strands,
  ohms: ((of ? (HARD[of] as number) : 3) * long) / strands,
  ...(of && { name: of }),
});

/** Two or three wires between the same cells and the same lamp. Where is the light the strongest? */
const wire: KindOf = {
  stage: "ohms",
  from: 0,
  make(d, level) {
    const many = level === 1 ? 3 : 2;
    const what = d.pick(level === 2 ? (["both", "both", "of"] as const) : (["long", "strands"] as const));
    const base = { long: d.whole(1, 3), strands: d.whole(1, 2) };
    const wires = Array.from({ length: many }, () => ({
      long: what === "long" || what === "both" ? d.whole(1, 4) : base.long,
      strands: what === "strands" || what === "both" ? d.whole(1, 4) : base.strands,
      of: what === "of" ? d.pick(Object.keys(HARD)) : undefined,
    }));
    const key = (w: (typeof wires)[number]) => `${w.long}/${w.strands}/${w.of}`;
    if (new Set(wires.map(key)).size !== many) return null;
    const boards = wires.map(
      (w): Board => ({
        cells: cells(2),
        load: { row: [thin("wire", w.long, w.strands, w.of), lamp("lamp")] },
      }),
    );
    const light = boards.map((b) => amps(run(b), "lamp"));
    const best = Math.max(...light);
    const top = light.filter((l) => Math.abs(l - best) < 1e-6).length;
    const even = top === many;
    if (!even && top !== 1) return null;
    const answer = even ? "even" : (LETTERS[light.indexOf(best)] as string);
    const say = (w: (typeof wires)[number]) =>
      what === "of"
        ? `חוט ${w.of}`
        : `${what === "strands" ? "" : `אורך ${w.long}`}${what === "both" ? ", " : ""}${what === "long" ? "" : w.strands === 1 ? "חוט אחד" : `${w.strands} חוטים צמודים`}`;
    return {
      boards,
      ask: "אותן סוללות ואותה נורה. איפה האור הכי חזק?",
      choices: [
        ...wires.map((w, i) => ({
          id: LETTERS[i] as string,
          name: `מעגל ${LETTERS[i]}`,
          tells: even
            ? "האור שווה בשני המעגלים"
            : LETTERS[i] === answer
              ? `במעגל ${LETTERS[i]}: ${say(w)}. הכי קל לעבור בו`
              : `במעגל ${LETTERS[i]}: ${say(w)}. קשה יותר לעבור בו, והאור חלש יותר`,
        })),
        {
          id: "even",
          name: "האור שווה",
          tells: even ? "האור שווה בשני המעגלים" : `האור במעגל ${answer} חזק יותר`,
        },
      ],
      answer,
      because: even
        ? "חוט ארוך מקשה, וחוטים צמודים מקלים. כאן זה יוצא בדיוק אותו דבר"
        : what === "of"
          ? "באותו אורך ובאותו עובי, הנחושת נותנת למטענים לעבור בקלות רבה יותר מהברזל"
          : what === "long"
            ? "ככל שהחוט הדק קצר יותר, הוא מתנגד פחות, והזרם בכל המעגל חזק יותר"
            : what === "strands"
              ? "יותר חוטים צמודים הם כמו חוט עבה: יש יותר מקום לעבור, וההתנגדות קטנה"
              : `במעגל ${answer} ההתנגדות הכי קטנה, כשמביאים בחשבון גם את האורך וגם את העובי`,
      how: [
        "מוצאים מה שונה בין החוטים: אורך, עובי או חומר",
        "ארוך פי 2 מתנגד פי 2. שני חוטים צמודים מתנגדים חצי",
        "פחות התנגדות, יותר זרם, יותר אור",
      ],
    };
  },
};

interface Change {
  id: string;
  name: string;
  why: string;
  to(b: Board): Board;
}
/** What one can do to a loop of a cell, a wire that holds back and a lamp. */
const changes = (long: number): Change[] => [
  {
    id: "place",
    name: "להעביר את החוט הדק לצד השני של הנורה",
    why: "המקום בלולאה לא משנה: אותו זרם עובר בכולה",
    to: (b) => ({ ...b, load: { row: [...(b.load as { row: readonly Tree[] }).row].reverse() } }),
  },
  {
    id: "longer",
    name: "להאריך את החוט הדק",
    why: "חוט ארוך יותר מתנגד יותר",
    to: (b) => swap(b, { wire: () => thin("wire", long + 1, 1) }),
  },
  {
    id: "shorter",
    name: "לקצר את החוט הדק",
    why: "חוט קצר יותר מתנגד פחות",
    to: (b) => swap(b, { wire: () => thin("wire", long - 1, 1) }),
  },
  {
    id: "thicker",
    name: "להצמיד לו עוד חוט כזה",
    why: "שני חוטים צמודים מתנגדים פחות מאחד",
    to: (b) => swap(b, { wire: () => thin("wire", long, 2) }),
  },
  {
    id: "cell",
    name: "להוסיף סוללה באותו כיוון",
    why: "עוד סוללה היא עוד 3 וולט של דחיפה",
    to: (b) => ({ ...b, cells: cells(b.cells.length + 1) }),
  },
  {
    id: "against",
    name: "להפוך סוללה אחת",
    why: "סוללה הפוכה דוחפת נגד האחרות",
    to: (b) => swap(b, { cell0: (c) => ({ ...c, turned: true }) }),
  },
  {
    id: "lamp",
    name: "להוסיף עוד נורה על אותה דרך",
    why: "גם לנורה יש התנגדות, והיא מתווספת",
    to: (b) => ({ ...b, load: { row: [...(b.load as { row: readonly Tree[] }).row, lamp("lamp2")] } }),
  },
];

/** One change makes the light stronger (or weaker, or leaves it as it is). Which? */
const change: KindOf = {
  stage: "ohms",
  from: 0,
  make(d: Dice, level) {
    const long = d.whole(2, 3);
    const board: Board = {
      cells: cells(d.whole(2, 3)),
      load: { row: d.mix<Tree>([thin("wire", long, 1), lamp("lamp")]) },
    };
    const before = amps(run(board), "lamp");
    const all = changes(long).map((c) => {
      const after = c.to(board);
      const now = amps(run(after), "lamp");
      const way = Math.abs(now - before) < 1e-6 ? "same" : now > before ? "up" : "down";
      return { ...c, after, way } as const;
    });
    const goal = d.pick(level === 0 ? (["up", "down"] as const) : (["up", "down", "same"] as const));
    const one = d.pick(all.filter((c) => c.way === goal));
    const rest = d.mix(all.filter((c) => c.way !== goal)).slice(0, 2 + Math.min(level, 1));
    const word = { up: "מתחזק", down: "נחלש", same: "לא משתנה" } as const;
    return {
      boards: [board],
      ask:
        goal === "same"
          ? "איזה שינוי לא ישפיע על האור?"
          : `איזה שינוי ${goal === "up" ? "יחזק" : "יחליש"} את האור?`,
      choices: d.mix([one, ...rest]).map((c) => ({
        id: c.id,
        name: c.name,
        board: c.after,
        tells: `${c.why}, והאור ${word[c.way]}`,
      })),
      answer: one.id,
      because: `${one.why}, ולכן האור ${word[goal]}`,
      how: [
        "שואלים על כל שינוי: הוא משנה את הדחיפה או את ההתנגדות?",
        "יותר דחיפה או פחות התנגדות: הזרם מתחזק",
        "אם שום דבר מאלה לא השתנה, גם האור לא משתנה",
      ],
    };
  },
};

export const ohms = { wire, change };
