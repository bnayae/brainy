import { type BerriesTask, berries } from "../logic";
import type { Words } from "./fractions/station";
import { ltr } from "./sums";

const { pairOf, roundOf, stepsOf, sumOf, TRAY, worth } = berries;

const sum = (t: BerriesTask) => ltr(`${t.parts.join(" + ")} = ${sumOf(t)}`);
const pair = (t: BerriesTask) => pairOf(t).map((i) => t.parts[i] ?? 0) as [number, number, number];
const asks = ({ parts: [a = 0, b = 0, c] }: BerriesTask): Words => ({
  name: c === undefined ? `אורזים ${a} ועוד ${b} תותים` : `אורזים ${a} ועוד ${b} ועוד ${c} תותים`,
  text: "כמה מקומות להכין, כדי שכולם ייכנסו?",
});
/** They teach a way. What one works out on it is left to whoever plays. */
const helps = ({ ask, parts: [a = 0, b = 0] }: BerriesTask): readonly [string, string] =>
  ({
    both: [
      `מתחילים מ-${Math.max(a, b)}, הסל הגדול`,
      Math.min(a, b) === 1 ? "ועולים צעד אחד" : `ועולים ${Math.min(a, b)} צעדים`,
    ],
    ten: [`כמה חסר ל-${a} כדי למלא שורה של 10?`, "לוקחים אותם מהסל השני. כמה נשאר בו?"],
    three: ["אילו שני סלים ממלאים יחד שורה של 10?", "ועכשיו מוסיפים את הסל שנשאר"],
    tens: ["קודם רק העשרות של שני הסלים. כמה הן?", "ואז היחידות. מסתתרת בהן עוד עשרת?"],
    near: [`${b} זה כמעט מספר עגול. איזה?`, "מוסיפים אותו. כמה הוספנו יותר מדי?"],
  })[ask] as [string, string];
function why(t: BerriesTask): Words {
  const [, b = 0] = t.parts;
  const text = {
    both: "ומה יוצא אם מתחילים מהסל השני?",
    ten: "שורה אחת מלאה. ומה עוד?",
    three: "שני סלים מילאו שורה. ומה עוד?",
    tens: "העשרות לחוד, והיחידות לחוד",
    near: `הוספנו ${roundOf(b)} במקום ${b}. ומה עכשיו?`,
  }[t.ask];
  return { name: `✓ ${sum(t)}`, text };
}
function unsure(s: berries.State): Words {
  const { task: t } = s;
  const reason = `${s.reasons?.all[s.chosen ?? -1] ?? ""}`;
  const text = {
    both: "אלה אותם שני סלים, בסדר הפוך",
    ten: "מה נשאר אחרי השורה המלאה?",
    three: "איזה סל לא היה בשורה המלאה?",
    tens: "מחברים עשרות, ואז יחידות",
    near: "מה שהוספנו יותר מדי צריך לרדת",
  }[t.ask];
  return { name: `${ltr(reason)} זה ${worth(reason)}, ולא ${sumOf(t)}`, text };
}
function done(t: BerriesTask): Words {
  const [a = 0, b = 0] = t.parts;
  const [x, y] = stepsOf(t);
  const text = () => {
    switch (t.ask) {
      case "both":
        return `וגם ${ltr(`${b} + ${a} = ${sumOf(t)}`)}`;
      case "ten":
        return x === 1 ? `אחד השלים שורה של 10, ועוד ${y}` : `${x} השלימו שורה של 10, ועוד ${y}`;
      case "three": {
        const [p, q, r] = pair(t);
        return `${p} ועוד ${q} הם שורה של 10, ועוד ${r}`;
      }
      case "tens":
        return `${x} בעשרות, ועוד ${y} ביחידות`;
      case "near":
        return `מוסיפים ${roundOf(b)}, ומורידים ${y}`;
    }
  };
  return { name: `✓ ${sum(t)}`, text: text() };
}
/** One sees it in the box: some found no place, or some places were for nobody. */
function off(t: BerriesTask, said: number): Words {
  const more = sumOf(t) - said;
  const text =
    more === 1
      ? "תות אחד נשאר בחוץ"
      : more > 1
        ? `${more} תותים נשארו בחוץ`
        : more === -1
          ? "מקום אחד נשאר ריק"
          : `${-more} מקומות נשארו ריקים`;
  return { name: `הכנו ${said} מקומות, וארזנו`, text };
}
/** `said`: what was chosen last. */
export function words(s: berries.State, said: number | null): Words {
  const { task, phase, hints } = s;
  if (phase === "why") return why(task);
  if (phase === "unsure") return unsure(s);
  if (phase === "done") return done(task);
  const hint = helps(task)[hints - 1];
  const now = phase === "off" && said !== null ? off(task, said) : asks(task);
  return { name: now.name, text: hint ?? now.text };
}
/** Another one of the same kind, solved step by step. */
export function shown(t: BerriesTask): readonly Words[] {
  const [a = 0, b = 0] = t.parts;
  const [x, y] = stepsOf(t);
  const way = (): Words => {
    switch (t.ask) {
      case "both":
        return {
          name: y === 1 ? `מתחילים מ-${x}, ועולים צעד אחד` : `מתחילים מ-${x}, ועולים ${y} צעדים`,
          text: Array.from({ length: y }, (_, i) => x + 1 + i).join(", "),
        };
      case "ten":
        return {
          name: x === 1 ? `אחד מהסל השני משלים ל-${TRAY}` : `${x} מהסל השני משלימים ל-${TRAY}`,
          text: y === 1 ? "ובסל השני נשאר עוד אחד" : `ובסל השני נשארו עוד ${y}`,
        };
      case "three": {
        const [p, q, r] = pair(t);
        return { name: `שורה של 10: ${p} ועוד ${q}`, text: `ונשאר הסל של ${r}` };
      }
      case "tens":
        return {
          name: `העשרות: ${ltr(`${a - (a % TRAY)} + ${b - (b % TRAY)} = ${x}`)}`,
          text: `היחידות: ${ltr(`${a % TRAY} + ${b % TRAY} = ${y}`)}`,
        };
      case "near":
        return {
          name: `במקום ${b} מוסיפים ${roundOf(b)}`,
          text: y === 1 ? `יוצא ${x}, וזה אחד יותר מדי` : `יוצא ${x}, וזה ${y} יותר מדי`,
        };
    }
  };
  return [asks(t), way(), done(t)];
}
