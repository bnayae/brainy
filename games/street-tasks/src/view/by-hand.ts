import type { Act } from "@brainy/world/town";
import type { Crate, Does, FruitKind, Held, PlayCamera } from "@brainy/world/town/plays";
import type { Button } from "./fractions/station";

// Once it is solved one may do something small by hand with one of the fruits. What the button, a finger and the words do
// meanwhile is the same at every stand.

/** What one does by hand with one of the fruits, as the button says it. */
const HANDS: Readonly<Record<Does, Act>> = {
  // A fruit with its leaf, in a hand that is open.
  take: {
    name: "לקחת אחד",
    drawing:
      "M7.500 8.500a4.500 4.500 0 1 0 9 0 4.500 4.500 0 1 0-9 0M12 4c.3-1.300 1.200-2 2.500-2M3.500 14.500c3 5.500 14 5.500 17 0M12 18.600V22",
  },
  // Half a fruit that is turned on a cone, over a glass.
  squeeze: {
    name: "לסחוט",
    drawing:
      "M6.500 9a5.500 5.500 0 0 1 11 0zM12 9v3M8 14.500l.8 7h6.400l.8-7zM19 4.500c1.500 1 2 2.500 1.700 4.200M20.700 8.700l-1.900-1M20.700 8.700l1.300-1.700",
  },
  cut: {
    name: "לחתוך",
    drawing:
      "M3.500 16.500C8 17 14 13 17 7.500l-2.500-2C11.500 10 7.500 14 3.500 16.500zM17 7.500l3.500-3.500M6 20.500h12",
  },
  again: {
    name: "לחתוך שוב",
    drawing:
      "M3.500 16.500C8 17 14 13 17 7.500l-2.500-2C11.500 10 7.500 14 3.500 16.500zM17 7.500l3.500-3.500M6 20.500h12",
  },
  // A quarter with a bite in it.
  bite: {
    name: "לנגוס",
    drawing:
      "M3 9.500c1 6 5 9.500 9 9.500s8-3.500 9-9.500h-4.500a2 2 0 0 1-3.300 1.300 2 2 0 0 1-3.200-.2A2 2 0 0 1 7.500 9.500zM9 14.500v.1M14.500 15v.1",
  },
  // A fruit that flies up in an arc.
  toss: {
    name: "לזרוק לקוף",
    drawing:
      "M14.500 6.500a3 3 0 1 0 6 0 3 3 0 1 0-6 0M17.500 3.500c.1-.9.600-1.400 1.500-1.500M3.500 20.500c.3-5.500 3-9.500 7.500-11.500M8 8l3.300.8-1 3.200",
  },
  split: {
    name: "לחתוך לשניים",
    drawing:
      "M3.500 16.500C8 17 14 13 17 7.500l-2.500-2C11.500 10 7.500 14 3.500 16.500zM17 7.500l3.500-3.500M6 20.500h12",
  },
  give: {
    name: "חצי לכל אחד",
    drawing:
      "M10 5.500a6.500 6.500 0 0 0 0 13zM14 5.500a6.500 6.500 0 0 1 0 13zM2.500 12H1M23 12h-1.500M7 10v.1M7 14v.1M17 10v.1M17 14v.1",
  },
  // Half a fruit over a glass, and drops.
  press: {
    name: "לסחוט",
    drawing:
      "M6.500 8.500a5.500 5.500 0 0 1 11 0zM10 11v1.500M14 11v1.500M12 12v2M8 15l.7 6.500h6.600L16 15z",
  },
  // A glass with a straw, on its way.
  serve: {
    name: "להגיש לקוף",
    drawing: "M4.500 9l1 11.500h7l1-11.500zM9 9l2-6.500h3M16.500 14h6M20 11.500l2.500 2.500-2.500 2.500",
  },
  // A fruit in two, and each half goes to another side.
  share: {
    name: "לחלק",
    drawing:
      "M10 5.500a6.500 6.500 0 0 0 0 13zM14 5.500a6.500 6.500 0 0 1 0 13zM2.500 12H1M23 12h-1.500M7 10v.1M7 14v.1M17 10v.1M17 14v.1",
  },
};
/** And what is said meanwhile. */
const SAID: Readonly<Record<FruitKind, Partial<Record<Does, string>>>> = {
  orange: { take: "רוצה מיץ? לוקחים תפוז אחד", squeeze: "לוחצים וסוחטים" },
  melon: {
    take: "לוקחים אבטיח אחד הצידה",
    cut: "מחליקים עליו אצבע, או לוחצים",
    again: "יש חצי. חותכים גם אותו לשניים",
    bite: "חצי של חצי הוא רבע. טועמים?",
  },
  apple: {
    take: "יש בתוכו הפתעה. לוקחים אחד",
    cut: "מחליקים עליו אצבע, או לוחצים",
    share: "כוכב של חמישה זרעים! חצי גם לקוף?",
  },
};
const GOT: Readonly<Record<FruitKind, string>> = {
  orange: "מיץ טרי, לדרך!",
  melon: "טעים! רבע, פחות ביס אחד",
  apple: "חצי לך, וחצי לקוף",
};
/** What is said when it happens in the hands of those who are there. */
const FEATS: Readonly<Record<string, { said: Partial<Record<Does, string>>; got(many: number): string }>> = {
  toss: {
    said: { take: "הקוף רעב. לוקחים תפוח אחד", toss: "זורקים לו אותו לפה!" },
    got: (n) => `${n} באוויר, בדיוק כמו שלקח!`,
  },
  cleave: {
    said: {
      take: "לוקחים אבטיח אחד",
      split: "מחליקים עליו אצבע, או לוחצים",
      give: "יש שני חצאים. חצי לכל אחד?",
    },
    got: () => "חצי ועוד חצי: אבטיח שלם נאכל",
  },
  juice: {
    said: { take: "הקוף צמא. לוקחים תפוז אחד", press: "לוחצים וסוחטים ביד", serve: "הכוס מלאה. מגישים?" },
    got: () => "מיץ טרי, והקוף שמח",
  },
};
/** What is said about it now, or nothing. */
export const saidOf = ({ hand: { does, got, feat, many = 0 } }: Crate, kind: FruitKind) => {
  const it = feat ? FEATS[feat] : null;
  if (it) return got ? it.got(many) : does && it.said[does];
  return got ? GOT[kind] : does && SAID[kind][does];
};
/** What the button does with it, or null when there is nothing to do. */
export const handed = ({ hand }: Crate): Button | null => {
  const { does, waits } = hand;
  if (!does) return null;
  return {
    act: HANDS[does],
    ready: waits,
    press() {
      hand.press();
      return CUTS.includes(does) || does === "toss" ? "throw" : "place";
    },
  };
};
/** What a finger does that goes through it, and what it does that only begins on it and goes up. */
const CUTS: readonly Does[] = ["cut", "again", "split"];
const UP = 0.1;
/** A finger cuts or throws, and the one button does the same. */
export const swiped = (crate: Crate, x: number, y: number, cam: PlayCamera, cut: () => void): Held | null => {
  const { does } = crate.hand;
  if (!does || !(CUTS.includes(does) || does === "toss") || !crate.under(x, y, cam)) return null;
  let done = false;
  return (to, down) => {
    if (done) return;
    if (does === "toss" ? y - down < UP : !crate.through([x, y], [to, down], cam)) return;
    done = true;
    if (!crate.hand.waits) return;
    crate.hand.press();
    cut();
  };
};
