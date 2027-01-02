import type { Act } from "@brainy/world/town";
import type { Crate, Does, Held, PlayCamera } from "@brainy/world/town/plays";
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
  // Both halves of an apple, with the star in them, and a hand turns each.
  twist: {
    name: "לפתוח",
    drawing:
      "M11 7.5a5.500 5.500 0 1 0 0 9M13 7.500a5.500 5.500 0 1 1 0 9M12 4.500v15M7 10.500v3M5.500 12h3M17 10.500v3M15.500 12h3",
  },
  // A fruit that comes down into two hands.
  catch: {
    name: "לתפוס",
    drawing:
      "M9 7a3 3 0 1 0 6 0 3 3 0 1 0-6 0M3.500 12.500c.5 4.500 3.500 7.500 7 8M20.500 12.500c-.5 4.500-3.500 7.500-7 8M7.500 12.500c.5 2 2 3.200 4.500 3.200s4-1.200 4.500-3.200",
  },
  // A strawberry over a bowl.
  dip: {
    name: "לטבול בשוקולד",
    drawing:
      "M12 13c-2.500-1.500-4-3.800-4-6 0-1.800 1.700-2.800 4-2.800s4 1 4 2.800c0 2.200-1.500 4.500-4 6zM12 4.200V2M9.500 3l2.500 1.200L14.500 3M3.500 14.500h17c0 4-3.500 7-8.500 7s-8.500-3-8.500-7z",
  },
  // An open hand, and what flies off it.
  five: {
    name: "כיף",
    drawing:
      "M7 13V7.500a1.300 1.300 0 0 1 2.600 0V11M9.600 11V5.500a1.300 1.300 0 0 1 2.600 0V11M12.200 11V6a1.300 1.300 0 0 1 2.600 0v6M14.800 12V8.500a1.300 1.300 0 0 1 2.600 0V15c0 3.500-2.200 6-5.400 6-2.800 0-4.300-1.300-5.500-3.500l-2.300-4a1.300 1.300 0 0 1 2.200-1.300L7 13M19.500 4.500l1.500-1.500M20.500 8h2",
  },
};
/** And what is said meanwhile. */
interface Said {
  said: Partial<Record<Does, string>>;
  got(many: number): string;
}
/** Where the strawberries are it is said about them. */
const BERRIES: Readonly<Record<string, Said>> = {
  dip: {
    said: { take: "מגיע לך אחד. לוקחים תות", dip: "טובלים אותו בשוקולד" },
    got: () => "תות בשוקולד. ממש טעים!",
  },
  toss: {
    said: { take: "הקוף רעב. לוקחים תות אחד", toss: "זורקים לו אותו לפה!" },
    got: (n) => `${n} באוויר: בדיוק היחידות!`,
  },
};
const FEATS: Readonly<Record<string, Said>> = {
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
  star: {
    said: {
      take: "יש בתוכו הפתעה. לוקחים תפוח אחד",
      twist: "פותחים אותו בשתי ידיים",
      toss: "כוכב של חמישה זרעים! חצי גם לקוף?",
    },
    got: () => "חצי לך, וחצי לקוף",
  },
  catch: {
    said: { catch: "לקוף יש יותר מדי. תופסים?" },
    got: (n) => `${n} הם ${n - 1} ועוד 1: אחד בשבילך!`,
  },
  spin: {
    said: { take: "הקוף רוצה להראות משהו. לוקחים תפוז אחד", toss: "זורקים לו אותו!" },
    got: () => "על קצה האצבע!",
  },
  five: {
    said: { five: "מגיע לך כיף" },
    got: () => "איזה צוות!",
  },
};
/** What is said about it now, or nothing. */
export const saidOf = ({ kind, hand: { does, got, feat, many } }: Crate) => {
  const it = (kind === "berry" && BERRIES[feat]) || FEATS[feat];
  return got ? it?.got(many) : does && it?.said[does];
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
const CUTS: readonly Does[] = ["split"];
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
