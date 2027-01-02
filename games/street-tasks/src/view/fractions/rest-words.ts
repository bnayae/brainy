import { type RestTask, rest } from "../../logic";
import type { Says } from "./points";
import { many, over, SAYS, said } from "./say";
import type { Words } from "./station";

const sumOf = (task: RestTask) => `${said(rest.wayOf(task))} : ${over(task.board)}`;
const boardsOf = (n: number) => (n === 1 ? "קרש אחד" : `${n} קרשים`);
/** The part of a board that fills what the whole ones leave. */
const partOf = (task: RestTask) => {
  const { left, each } = rest.measured(task);
  return { n: left, of: each };
};
const turned = ({ board }: RestTask) => over({ n: board.of, of: board.n });
/** What is said of a board that is longer than all of the way. */
function longer(s: rest.State): Words {
  const { task, phase, did, hints, solved } = s;
  const { board, offers } = task;
  const { left, each } = rest.measured(task);
  const names = many(board.of);
  const right = said(rest.answer(task));
  if (phase === "why")
    return {
      name: `✓ ${right} מהקרש`,
      text: hints ? `סופרים רק ${names}: כמה בתעלה, וכמה בקרש?` : "איזה חילוק נותן אותו דבר?",
    };
  if (phase === "unsure")
    return { name: "זה לא נותן את החלק הזה", text: `בתעלה יש ${left} ${names}, ובקרש ${each}` };
  if (phase === "done")
    return {
      name: `${sumOf(task)} = ${left} : ${each} = ${right}`,
      text: `שני הצדדים נמדדו ב${names}, ולכן גדלו פי ${board.of}`,
    };
  const help = [
    `מודדים הכול ב${names}. כמה כאלה יש בתעלה?`,
    `בקרש יש ${each} ${names}. איזה חלק מהם נכנס לתעלה?`,
  ];
  const hint = help[hints - 1];
  if (phase === "off" && did.pick !== null) {
    const text = offers[did.pick] ?? "";
    const { part } = rest.partIn(text);
    return {
      name:
        part && part.n * each < left * part.of
          ? `${said(text)} מהקרש לא מכסה את התעלה`
          : `${said(text)} מהקרש עובר את הסוף`,
      text: hint ?? "הולכים אל חלק אחר",
    };
  }
  return {
    name: `איזה חלק מקרש של ${over(board)} מכסה ${said(rest.wayOf(task))}?`,
    text: hint ?? (solved < SAYS ? "הקרש ארוך מהתעלה, אז מספיק חלק ממנו" : ""),
  };
}

export const CLUES: Readonly<Record<rest.Clue, Says<RestTask>>> = {
  fits: {
    name: "שלמים",
    drawing: "M3 9h18v6H3zM9 9v6M15 9v6",
    says: () => ({ name: "קודם מניחים קרשים שלמים", text: "כמה כאלה נכנסים לפני סוף התעלה?" }),
  },
  left: {
    name: "השארית",
    drawing: "M3 9h11v6H3zM17 9h1M20 9h1v1M21 13v2h-1M18 15h-1v-1",
    says: () => ({ name: "מה שנשאר נמדד בקרש", text: "איזה חלק מקרש ימלא בדיוק את מה שנשאר?" }),
  },
  cut: {
    name: "חלקים",
    drawing: "M3 9h18v6H3zM6.600 9v6M10.200 9v6M13.800 9v6M17.400 9v6",
    says: ({ board }) => ({
      name: `חותכים את הקרש ל${many(board.of)}`,
      text: "גם את התעלה מודדים באותם חלקים",
    }),
  },
  same: {
    name: "שני צדדים",
    drawing: "M4 7h7v4H4zM13 7h7v4h-7zM4 15h7M13 15h7M7.500 13v4M16.500 13v4",
    says: ({ board }) => ({
      name: `בכל שלם יש ${board.of} ${many(board.of)}`,
      text: `כשסופרים ${many(board.of)}, גם התעלה וגם הקרש גדלים פי ${board.of}`,
    }),
  },
  turned: {
    name: "להפוך",
    drawing: "M5 9a7.500 7.500 0 0 1 13-2M18 3v4h-4M19 15a7.500 7.500 0 0 1-13 2M6 21v-4h4",
    says: () => ({ name: "לחלק בקרש זה לכפול בו כשהוא הפוך", text: "המספר שלמעלה ומה שלמטה מתחלפים" }),
  },
};

export function words(s: rest.State): Words {
  if (rest.longer(s.task)) return longer(s);
  const { task, phase, did, hints, solved } = s;
  const { board, offers, level } = task;
  const { boards: fit } = rest.measured(task);
  const right = said(rest.answer(task));
  const names = many(board.of);
  const part = partOf(task);
  const full = `${sumOf(task)} = ${right}`;
  const next = (text: string) => (solved < SAYS ? text : "");
  const turns = level >= rest.TURNS;
  const inBoard = `בקרש יש ${board.n} ${names}, והתמלאו ${part.n} מהם`;
  if (phase === "why")
    return {
      name: `✓ נכנסים ${right} קרשים`,
      text: turns
        ? hints
          ? "הופכים רק את הקרש. התעלה נשארת כמו שהיא"
          : "איזה כפל נותן אותו דבר?"
        : hints
          ? `מסתכלים על קרש אחד: יש בו ${board.n} ${names}`
          : "איזה חלק מקרש מילא את מה שנשאר?",
    };
  if (phase === "unsure")
    return turns
      ? { name: "זה לא נותן את מספר הקרשים", text: `הופכים רק את הקרש: ${over(board)} נהיה ${turned(task)}` }
      : { name: "זה חלק אחר של קרש", text: inBoard };
  if (phase === "done")
    return {
      name: turns ? `${sumOf(task)} = ${said(rest.wayOf(task))} × ${turned(task)}` : full,
      text: turns
        ? `${boardsOf(fit)} ועוד ${over(part)} מקרש`
        : part.n === 1
          ? `בקרש יש ${board.n} ${names}, והתמלא אחד מהם`
          : inBoard,
    };
  const help = [
    `בקרש יש ${board.n} ${names}. כמה כאלה יש בתעלה?`,
    `כל ${board.n} ${names} הם קרש. מה שנשאר הוא חלק מקרש`,
  ];
  const hint = help[hints - 1];
  const ask = `כמה קרשים של ${over(board)} נכנסים ב-${said(rest.wayOf(task))}?`;
  if (phase === "off" && did.pick !== null) {
    const text = offers[did.pick] ?? "";
    const { part: laid, boards: whole } = rest.partIn(text);
    const less = whole < fit || (whole === fit && !!laid && laid.n / laid.of < part.n / part.of);
    const over1 = rest.leftOver(task);
    const confused = whole === fit && laid && laid.n * over1.of === over1.n * laid.of;
    return {
      name: `${said(text)} קרשים ${less ? "לא מכסים" : "עוברים את הסוף"}`,
      text:
        hint ??
        (confused
          ? `נשאר ${over(over1)} משלם, אבל קרש הוא ${over(board)}`
          : "מה שנשאר נמדד בקרש. הולכים אל מספר אחר"),
    };
  }
  return { name: ask, text: hint ?? next("כמה שלמים נכנסים, ומה נשאר?") };
}
/** Another ditch, solved step by step. */
export function shown(task: RestTask): readonly Words[] {
  const { way, board, level } = task;
  const { all, boards: fit } = rest.measured(task);
  const names = many(board.of);
  const part = partOf(task);
  if (rest.longer(task))
    return [
      { name: `${sumOf(task)} = ?`, text: "הקרש ארוך מהתעלה. איזה חלק ממנו מכסה אותה?" },
      {
        name: `בקרש יש ${part.of} ${names}`,
        text: `חותכים אותו, וכל חלק הוא ${over({ n: 1, of: part.of })} מהקרש`,
      },
      { name: `בתעלה יש ${part.n} ${names}`, text: `כי בכל שלם יש ${board.of}` },
      { name: `${part.n} מתוך ${part.of}: ${over(part)} מהקרש`, text: "רק החלקים שבתעלה נספרים" },
      {
        name: `${sumOf(task)} = ${part.n} : ${part.of} = ${said(rest.answer(task))}`,
        text: "שני הצדדים נמדדו באותם חלקים",
      },
    ];
  return [
    { name: `${sumOf(task)} = ?`, text: "כמה קרשים שלמים נכנסים, ומה נשאר?" },
    {
      name:
        way.of === board.of
          ? `בתעלה יש ${all} ${names}`
          : `${said(rest.wayOf(task))} = ${over({ n: all, of: board.of })}`,
      text: "מודדים את התעלה בחלקים של הקרש",
    },
    {
      name: `כל ${board.n} ${names} הם קרש`,
      text:
        fit === 1
          ? `מ-${all} יוצא קרש אחד, ונשארו ${part.n}`
          : `מ-${all} יוצאים ${fit} קרשים, ונשארו ${part.n}`,
    },
    { name: `נשארו ${part.n} מתוך ${board.n}: ${over(part)} מקרש`, text: "את השארית מודדים בקרש, לא בשלם" },
    {
      name: `${sumOf(task)} = ${said(rest.answer(task))}`,
      text:
        level >= rest.TURNS
          ? `וזה כמו ${said(rest.wayOf(task))} × ${turned(task)}`
          : "הקרשים השלמים, והחלק מקרש",
    },
  ];
}
