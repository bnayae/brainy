import type { Which } from "./pair";
import type { State } from "./session";

/** What is read over the hall: words, and in them one of the two words of the pair. */
export interface Told {
  title: (string | { word: Which })[];
  more: string;
}
const [want, got] = [{ word: "want" }, { word: "got" }] as const;
export function told({ step, pair, heard, right }: State): Told {
  const is = (w: Which) => `${pair[w].id} זה ${pair[w].means}.`;
  switch (step) {
    case "ask":
    case "says":
      return { title: ["איזה פה אומר ", want, "?"], more: `${is("want")} הולכים לעיגול שלו.` };
    case "oops":
      return { title: ["רצינו ", want, ", קיבלנו ", got, "!"], more: pair.wakes ?? is("got") };
    case "see":
      return { title: ["מה השתנה בפה?"], more: pair.what };
    case "yes":
      return { title: [want, "! יצא בדיוק"], more: `${pair.want.mouth}.` };
    case "ear":
      return { title: [want, " או ", got, "?"], more: "עכשיו רק שומעים, והולכים לעיגול." };
    case "told": {
      const was = heard ?? "want";
      return {
        title: [right ? "נכון, זה " : "הפעם זה היה ", { word: was }],
        more: right ? is(was) : `${is(was)} אפשר לשמוע שוב.`,
      };
    }
    case "end":
      return { title: ["חמש טעויות קמו לחיים"], more: "ועכשיו אתם יודעים לתקן כל אחת." };
  }
}
