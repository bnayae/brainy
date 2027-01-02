import { say } from "../../circuits";
import { amps, type Board, cells, LETTERS, type Leaf, lamp, meter, run, type Tree } from "../board";
import { type KindOf, near } from "../exercise";

const show = (b: Board, id: string) => say(amps(run(b), id));
/** So many lamps and resistors in a row that their ohms come out simple, in any order. */
const KEEPS = [1, 2, 3] as const;

/** One meter shows a number. What does the other show, at another place of the same loop? */
const other: KindOf = {
  stage: "same",
  from: 0,
  make(d, level) {
    const lamps = level + 1;
    // All alike, so that no light is stronger than another and leads astray.
    const own = d.pick(KEEPS);
    const inside: Tree[] = Array.from({ length: lamps }, (_, i) => lamp(`lamp${i}`, own));
    const cut = d.whole(1, inside.length);
    const load = (known: string): Tree => ({
      row: [meter("first", "א", known), ...inside.slice(0, cut), meter("second", "ב"), ...inside.slice(cut)],
    });
    const many = d.whole(1, 4);
    const flow = show({ cells: cells(many), load: load("") }, "first");
    const now = run({ cells: cells(many), load: load("") });
    if (!flow || amps(now, "first") < 1 || (level === 0 && !Number.isInteger(amps(now, "first"))))
      return null;
    const i = amps(now, "second");
    const numbers = near(
      d,
      i,
      [0, i / 2, i - 1, i + 1, i * 2].filter((n) => n >= 0 && say(n) && (level > 0 || Number.isInteger(n))),
    );
    return {
      boards: [{ cells: cells(many), load: load(flow) }],
      ask: `מד א מראה ${flow} אמפר. מה יראה מד ב?`,
      choices: numbers.map((n) => ({
        id: String(n),
        name: `${say(n)} אמפר`,
        tells:
          n === i
            ? `גם מד ב מראה ${flow}`
            : n < i
              ? `מד ב מראה ${flow}. שום מטען לא נעלם בדרך`
              : `מד ב מראה ${flow}. שום מטען לא נוסף בדרך`,
      })),
      answer: String(i),
      because: `יש רק דרך אחת, וכל המטענים זזים בה יחד. ${lamps === 1 ? "הנורה מקבלת" : "הנורות מקבלות"} מהם אנרגיה, לא אותם`,
      how: [
        "בודקים: יש מקום שבו הדרך מתפצלת?",
        "אם לא, כל מטען שעובר במד הראשון עובר גם בשני",
        "ולכן בכל הלולאה עובר אותו זרם",
      ],
    };
  },
};

/** One of the meters is broken. Only who knows that it is the same all round can tell which. */
const broken: KindOf = {
  stage: "same",
  from: 0,
  make(d, level) {
    const many = 3 + level;
    const own = d.pick(KEEPS);
    const inside = Array.from({ length: many - 1 }, (_, i) => lamp(`lamp${i}`, own));
    const marks = LETTERS.slice(0, many);
    const load = (names: readonly string[]): Tree => ({
      row: marks.flatMap((m, i): Leaf[] => [
        meter(`m${m}`, m, names[i] ?? ""),
        ...(inside[i] ? [inside[i] as Leaf] : []),
      ]),
    });
    const board = (names: readonly string[]): Board => ({ cells: cells(d.whole(2, 5)), load: load(names) });
    const plain = board([]);
    const i = amps(run(plain), "mא");
    const right = say(i);
    if (!right || i < 1 / 2 || (level === 0 && !Number.isInteger(i))) return null;
    const odd = d.whole(0, many - 1);
    const wrong = say(
      d.pick([i / 2, i * 2, i + 1].filter((n) => say(n) && n !== i && (level > 0 || Number.isInteger(n)))),
    );
    if (!wrong) return null;
    const answer = marks[odd] as string;
    return {
      boards: [{ ...plain, load: load(marks.map((_, k) => (k === odd ? wrong : right))) }],
      ask: "אחד המדים התקלקל ומראה מספר לא נכון. איזה?",
      choices: marks.map((m) => ({
        id: m,
        name: `מד ${m}`,
        tells:
          m === answer
            ? `מחליפים את ${m}, ועכשיו כולם מראים ${right}`
            : `מחליפים את ${m}, וגם החדש מראה ${right}`,
      })),
      answer,
      because: `בלולאה אחת הזרם שווה בכל מקום: ${right} אמפר. רק מד ${answer} מראה ${wrong}`,
      how: [
        "בודקים שיש רק דרך אחת, בלי פיצול",
        "אם כך, כל המדים צריכים להראות אותו מספר",
        "מי ששונה מכולם הוא זה שהתקלקל, גם אם הוא אחרי נורה",
      ],
    };
  },
};

export const same = { other, broken };
