import { type BoardsTask, boards } from "../../logic";
import { many as namesOf, one, over, SAYS } from "./say";
import type { Words } from "./station";

const long = (f: { n: number; of: number }) => (f.of === 1 ? `${f.n}` : over(f));
export function words(s: boards.State): Words {
  const { task, phase, did, hints, solved } = s;
  const { way, board } = task;
  const many = boards.answer(task);
  const next = (text: string) => (solved < SAYS ? text : "");
  const sum = `${long(way)} : ${long(board)}`;
  const name = `${sum} = ?`;
  const full = `${sum} = ${many}`;
  const turned = long({ n: board.of, of: board.n });
  if (phase === "why")
    return {
      name: `✓ ${full}`,
      text: hints ? "מחשבים כל כפל. מאיזה מהם יוצא אותו מספר?" : next("איזה כפל נותן אותו דבר? הולכים אליו"),
    };
  if (phase === "unsure")
    return { name: "זה לא נותן את מספר הקרשים", text: `הופכים רק את הקרש: ${over(board)} נהיה ${turned}` };
  if (phase === "done")
    return {
      name: `${sum} = ${long(way)} × ${turned} = ${many}`,
      text: `${many} קרשים של ${over(board)} מכסים ${long(way)}`,
    };
  const help = [
    `לחלק זה לשאול: כמה פעמים ${over(board)} נכנס ב-${long(way)}?`,
    way.of === 1 && way.n > 1
      ? "קודם שלם אחד: כמה קרשים כאלה מכסים אותו?"
      : `מונחים זה ליד זה. כמה ${namesOf(board.of)} יש בכל התעלה?`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const said = task.offers[did.pick] ?? 0;
    return {
      name:
        said < many
          ? `${said === 1 ? "קרש אחד לא מספיק" : `${said} קרשים לא מספיקים`}`
          : `${said} קרשים זה יותר מדי`,
      text:
        hint ??
        (said < many ? "נשאר חלק לא מכוסה. הולכים אל מספר אחר" : "הם עוברים את הסוף. הולכים אל מספר אחר"),
    };
  }
  return { name, text: hint ?? next(`כמה קרשים של ${over(board)} מכסים את התעלה?`) };
}
/** Another ditch, solved step by step. */
export function shown(task: BoardsTask): readonly Words[] {
  const { way, board } = task;
  const many = boards.answer(task);
  const all = boards.inBoards(task);
  const names = namesOf(board.of);
  const sum = `${long(way)} : ${long(board)}`;
  return [
    { name: `${sum} = ?`, text: `כמה פעמים ${over(board)} נכנס ב-${long(way)}?` },
    { name: `מודדים ב${names}`, text: `בשלם אחד יש ${board.of} ${names}` },
    {
      name: `${way.n === 1 && way.of === 1 ? "שלם אחד הוא" : `${long(way)} הם`} ${over({ n: all, of: board.of })}`,
      text: way.of === 1 ? `כי ${way.n} × ${board.of} = ${all}` : "אותו אורך, בחלקים של הקרשים",
    },
    {
      name: `${sum} = ${many}`,
      text:
        board.n === 1
          ? `כל קרש הוא ${one(board.of)}, אז צריך ${many}`
          : `כל קרש לוקח ${board.n} כאלה: ${all} : ${board.n} = ${many}`,
    },
    {
      name: `${long(way)} × ${long({ n: board.of, of: board.n })} = ${many}`,
      text: "לחלק בקרש זה כמו לכפול בו כשהוא הפוך",
    },
  ];
}
