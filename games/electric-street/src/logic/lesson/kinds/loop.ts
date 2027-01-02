import { amps, type Board, cells, DARK, LETTERS, type Leaf, lamp, run, swap, type Tree } from "../board";
import type { Dice } from "../dice";
import type { KindOf } from "../exercise";

/** Materials, and never things from a home: nobody should think of trying them at a socket. */
export const LETS = ["נחושת", "ברזל", "אלומיניום", "כסף", "זהב", "גרפיט", "פליז"] as const;
export const STOPS = ["עץ", "זכוכית", "גומי", "פלסטיק", "קרמיקה", "נייר"] as const;
const bar = (id: string, name: string, lets: boolean, mark?: string): Leaf => ({
  id,
  kind: lets ? "wire" : "block",
  as: "bar",
  name,
  ...(mark && { mark }),
});
const lit = (b: Board, id = "lamp") => amps(run(b), id) > DARK;
/** Whatever stops there gives way: the switch is closed, the gap is joined, and the material becomes copper. */
const mend = (part: Leaf): Leaf =>
  part.kind === "switch"
    ? { ...part, shut: true }
    : part.as === "bar"
      ? bar(part.id, "נחושת", true, part.mark)
      : through(part);
const through: (part: Leaf) => Leaf = ({ id, mark }) => ({ id, kind: "wire", ...(mark && { mark }) });

/** One place on the way: whole or cut, and what is said of it. */
function place(d: Dice, level: number, mark: string, whole: boolean): { part: Leaf; says: string } {
  const id = `p${mark}`;
  const what = d.pick(level ? (["switch", "join", "bar", "bar"] as const) : (["switch", "join"] as const));
  if (what === "switch")
    return { part: { id, kind: "switch", shut: whole, mark }, says: whole ? "המפסק סגור" : "המפסק פתוח" };
  if (what === "join")
    return { part: { id, kind: whole ? "wire" : "block", mark }, says: whole ? "החוט שלם" : "יש רווח בחוט" };
  const name = d.pick(whole ? LETS : STOPS);
  return { part: bar(id, name, whole, mark), says: whole ? `${name} מוליך` : `${name} לא מוליך` };
}

/** Will it light, and if not, where is the way cut? Saying only yes or no could be a guess. */
const path: KindOf = {
  stage: "loop",
  from: 0,
  make(d, level) {
    const cut = d.chance(70) ? d.whole(0, 2) : -1;
    const places = LETTERS.slice(0, 3).map((mark, i) => ({ mark, ...place(d, level, mark, i !== cut) }));
    // A cut that has a whole way beside it stops nothing.
    const beside = level === 2 && cut >= 0 && d.chance(50);
    const order = d.mix<Tree>([
      lamp("lamp"),
      ...places.map(
        ({ part }, i): Tree => (beside && i === cut ? { side: [part, { id: "round", kind: "wire" }] } : part),
      ),
    ]);
    const board: Board = { cells: cells(d.whole(1, 2)), load: { row: order } };
    const lights = lit(board);
    const stop = places.find(({ part }) => !lights && lit(swap(board, { [part.id]: through })));
    if (!lights && !stop) return null;
    const odd = places[cut];
    return {
      boards: [board],
      ask: "הנורה תאיר? אם לא, איפה הדרך נקטעת?",
      choices: [
        {
          id: "lights",
          name: "תאיר",
          tells: stop ? "הנורה חשוכה. באחד המקומות הדרך קטועה, והמטענים עומדים בכל המעגל" : "הנורה מאירה",
        },
        ...places.map(({ mark, says }) => ({
          id: mark,
          name: `נקטעת ב-${mark}`,
          ...(mark === stop?.mark && { board: swap(board, { [`p${mark}`]: mend }) }),
          tells:
            mark === stop?.mark
              ? "מצאת את המקום שעוצר הכול"
              : beside && mark === odd?.mark
                ? `ב-${mark} ${says}, אבל לידו יש דרך אחרת`
                : `ב-${mark} ${says}, ואפשר לעבור שם`,
        })),
      ],
      answer: stop?.mark ?? "lights",
      because: stop
        ? `ב-${stop.mark} ${stop.says}. בלי דרך שלמה המטענים לא זזים בשום מקום, גם לא לפני הרווח`
        : beside && odd
          ? `ב-${odd.mark} ${odd.says}, אבל יש לידו חוט שלם. הדרך מהפלוס אל המינוס שלמה`
          : "הדרך שלמה: מהפלוס, דרך הנורה ובחזרה אל המינוס",
      how: [
        "שמים אצבע על הפלוס של הסוללה",
        "הולכים עם החוט, ובכל מקום שואלים: אפשר לעבור כאן?",
        "אם אי אפשר, מחפשים דרך אחרת לידו. אם הגענו אל המינוס, הדרך שלמה",
      ],
    };
  },
};

/** Which of the materials closes the gap, and later: which one doesn't. */
const material: KindOf = {
  stage: "loop",
  from: 0,
  make(d, level) {
    const odd = level > 0 && d.chance(50);
    const count = level ? 4 : 3;
    const [good, bad] = [d.mix(LETS), d.mix(STOPS)];
    const names = odd ? [bad[0], ...good.slice(0, count - 1)] : [good[0], ...bad.slice(0, count - 1)];
    const gap: Leaf = { id: "gap", kind: "block", mark: "?" };
    const board: Board = { cells: cells(2), load: { row: d.mix<Tree>([lamp("lamp"), gap]) } };
    const tried = (names as string[]).map((name) => {
      const with_ = swap(board, { gap: () => bar("gap", name, (LETS as readonly string[]).includes(name)) });
      return { name, board: with_, lights: lit(with_) };
    });
    const right = tried.filter((t) => t.lights !== odd);
    if (right.length !== 1) return null;
    const answer = (right[0] as (typeof tried)[number]).name;
    return {
      boards: [board],
      ask: odd ? "כל החומרים מדליקים את הנורה, חוץ מאחד. איזה?" : "איזה חומר סוגר את הרווח ומדליק את הנורה?",
      choices: d.mix(tried).map((t) => ({
        id: t.name,
        name: t.name,
        board: t.board,
        tells: t.lights
          ? `${t.name}: המטענים עוברים, והנורה מאירה`
          : `${t.name}: המטענים נעצרים, והנורה חשוכה`,
      })),
      answer,
      because: odd
        ? `ב${answer} אין כמעט מטענים שחופשיים לזוז, ולכן המעגל נשאר פתוח`
        : `ב${answer} יש מטענים שחופשיים לזוז, ולכן המעגל נסגר`,
      how: [
        "שואלים על כל חומר: יש בו מטענים שחופשיים לזוז?",
        "במתכות ובגרפיט יש, ולכן הם מוליכים",
        "ברוב החומרים האחרים אין, והם מבודדים",
      ],
    };
  },
};

/** Two or three switches, in a row or side by side: which of them matters? */
const switches: KindOf = {
  stage: "loop",
  from: 1,
  make(d, level) {
    const s = (mark: string): Leaf => ({ id: mark, kind: "switch", shut: false, mark });
    const [a, b, c] = d.mix(LETTERS.slice(0, 3)) as [string, string, string];
    const with_ = (load: Tree, shut: readonly string[]): Board =>
      swap(
        { cells: cells(2), load },
        Object.fromEntries(shut.map((m) => [m, (p: Leaf) => ({ ...p, shut: true }) as Leaf])),
      );
    const on = (load: Tree, shut: readonly string[]) => lit(with_(load, shut));
    if (level === 1) {
      const [x, y] = d.mix(["א", "ב"]) as [string, string];
      const row = d.chance(50);
      const load: Tree = row
        ? { row: d.mix<Tree>([s(x), lamp("lamp"), s(y)]) }
        : { row: d.mix<Tree>([lamp("lamp"), { side: [s(x), s(y)] }]) };
      const [one, two, both] = [on(load, ["א"]), on(load, ["ב"]), on(load, ["א", "ב"])];
      if (!both || one !== two) return null;
      const board: Board = { cells: cells(2), load };
      const shown = one
        ? "גם אחד מספיק: כל מפסק סוגר דרך שלמה משלו"
        : "עם אחד בלבד הדרך עדיין קטועה במפסק השני";
      return {
        boards: [board],
        ask: "מה צריך לסגור כדי שהנורה תאיר?",
        choices: [
          {
            id: "both",
            board: with_(load, ["א", "ב"]),
            name: "את שניהם",
            tells: one ? shown : "שניהם סגורים, והנורה מאירה",
          },
          {
            id: "one",
            board: with_(load, ["א"]),
            name: "מספיק אחד מהם",
            tells: one ? "אחד סגור, והנורה מאירה" : shown,
          },
          {
            id: "a",
            board: with_(load, ["א"]),
            name: "רק את א",
            tells: one ? "א מספיק, אבל גם ב מספיק" : shown,
          },
          {
            id: "b",
            board: with_(load, ["ב"]),
            name: "רק את ב",
            tells: one ? "ב מספיק, אבל גם א מספיק" : shown,
          },
        ],
        answer: one ? "one" : "both",
        because: one
          ? "המפסקים זה לצד זה. כל אחד מהם פותח דרך משלו, ולזרם מספיקה דרך אחת"
          : "שני המפסקים על אותה דרך. מפסק אחד פתוח קוטע את כולה",
        how: [
          "סוגרים במחשבה רק מפסק אחד",
          "הולכים מהפלוס אל המינוס: הגענו?",
          "עושים אותו דבר עם המפסק השני, ומשווים",
        ],
      };
    }
    const must = d.chance(50);
    const load: Tree = must
      ? { row: d.mix<Tree>([lamp("lamp"), s(a), { side: [s(b), s(c)] }]) }
      : { row: d.mix<Tree>([lamp("lamp"), { side: d.mix<Tree>([{ row: [s(a), s(b)] }, s(c)]) }]) };
    const marks = ["א", "ב", "ג"];
    const right = marks.filter((m) =>
      must
        ? !on(
            load,
            marks.filter((o) => o !== m),
          )
        : on(load, [m]),
    );
    if (right.length !== 1) return null;
    const answer = right[0] as string;
    return {
      boards: [{ cells: cells(2), load }],
      ask: must ? "בלי איזה מפסק הנורה לא תאיר לעולם?" : "סוגרים רק מפסק אחד, והנורה מאירה. איזה?",
      choices: marks.map((m) => ({
        id: m,
        name: m,
        board: with_(load, must ? marks.filter((o) => o !== m) : [m]),
        tells: must
          ? m === answer
            ? `בלי ${m} הנורה חשוכה, גם כששני האחרים סגורים`
            : `גם בלי ${m} הנורה מאירה, כששני האחרים סגורים`
          : m === answer
            ? `${m} לבדו סוגר דרך שלמה`
            : `עם ${m} לבדו הדרך עדיין קטועה`,
      })),
      answer,
      because: must
        ? `כל הדרכים עוברות דרך ${answer}. לשני האחרים יש תחליף, כי הם זה לצד זה`
        : `ל-${answer} יש דרך משלו. שני האחרים על אותה דרך, וצריך את שניהם`,
      how: [
        "מוצאים את כל הדרכים מהפלוס אל המינוס",
        "בכל דרך רושמים אילו מפסקים יש עליה",
        must ? "מחפשים מפסק שנמצא על כל הדרכים" : "מחפשים דרך שיש עליה רק מפסק אחד",
      ],
    };
  },
};

export const loop = { path, material, switches };
