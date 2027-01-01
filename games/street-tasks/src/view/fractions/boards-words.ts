import { boards } from "../../logic";
import { one, over, SAYS } from "./say";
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
      text: hints
        ? board.n === 1
          ? `בכל שלם יש ${board.of} כאלה, אז כופלים ב-${board.of}`
          : `הופכים את ${over(board)} ל-${turned}, וכופלים`
        : next("איזה כפל נותן אותו דבר? הולכים אליו"),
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
    board.n === 1
      ? `בשלם אחד נכנסים ${board.of} קרשים של ${one(board.of)}`
      : `סופרים קרשים: ${over(board)}, ${over({ n: board.n * 2, of: board.of })}, ${over({ n: board.n * 3, of: board.of })}`,
    `צריך ${many} קרשים`,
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
