import type { GameProps } from "@brainy/game-sdk";
import { mosaicFiles, mosaic as site } from "@brainy/world/mosaic";
import { mosaic } from "../../logic";
import { type Around, type Kept, Screen } from "../Game";
import type { Place } from "../place";
import { FigurePlan, FoxPlan } from "./Plan";
import { mosaicScene } from "./scene";

/** The mosaic on the square of the geometry: a fox made of parts, and at the end it lives. */
const place: Place<mosaic.Fox, mosaic.Ground> = {
  title: "הפסיפס",
  // The fox is built from its body on, so what was there lately says nothing here.
  begin: ({ keep: _, ...options }) => new mosaic.Session(options),
  site,
  scene: mosaicScene,
  // The steps are made by the game itself, so they have no circle.
  pads: { aim: "aim", move: "twin" },
  spotName: { aim: "העיגול של כמות האור", move: "" },
  actions: { move: { name: "", drawing: null } },
  // The fox is learned from beginning to end. There is no test about it.
  subjects: [],
  subjectName: { fox: "השועל" },
  stageOf: () => "body",
  say: {
    next: "לחלק הבא",
    back: "בחזרה לפסיפס",
    like: "פותרים יחד צורה דומה",
    found: (n) => `זהו! ${n}`,
    also: "ככה עושים גם בשועל שלנו.",
    amount: "כמה אור",
    current: "החלק שבאמצע",
    waits: "השועל עוד מחכה לחלקים שחסרים לו",
    flat: "הפסיפס בתלת-ממד לא נפתח במכשיר הזה, אז הוא מופיע בציור.",
  },
  Ground: ({ ground: g }) =>
    g.all ? (
      <FoxPlan done={[...g.done, ...g.asked, ...g.also]} />
    ) : (
      <FigurePlan
        figure={g.figure}
        joined={g.joined}
        full={g.poured?.full}
        over={g.over}
        behind={g.ghost ? undefined : { done: g.done }}
      />
    ),
  Step: ({ together: t }) => (
    <FigurePlan
      figure={t.figure}
      joined={t.steps[t.index]?.joined}
      full={t.steps[t.index] ? [] : t.figure.forms.map(() => 1)}
    />
  ),
  Answer: ({ item }) => <FigurePlan figure={mosaic.figureOf(item)} />,
  Reason: ({ item, reason: { point } }) => (
    <FigurePlan
      figure={mosaic.figureOf(item)}
      joined={Number(!!point.joined)}
      over={point.whole}
      lengths={false}
    />
  ),
};
const around: Around = { back: "geometry" };
const kept: Kept<mosaic.Fox, mosaic.Ground> = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.round = undefined;
  kept.home = undefined;
};
/** What this place is made of, so that it can be brought ahead. */
export const files = mosaicFiles;

export default function Game(props: GameProps<mosaic.FoxItem>) {
  return <Screen place={place} around={around} kept={kept} {...props} />;
}
