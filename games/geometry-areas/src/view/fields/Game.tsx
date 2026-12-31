import type { GameProps } from "@brainy/game-sdk";
import { fields as site } from "@brainy/world/fields";
import { fields } from "../../logic";
import { type Around, type Kept, Screen } from "../Game";
import type { Place } from "../place";
import { actions } from "./drawings";
import { FieldPlan } from "./FieldPlan";
import { fieldScene } from "./scene";

/** The fields beside the city: beds, trees, a tractor, and water. */
const place: Place<fields.Fields, fields.Ground> = {
  title: "השדות",
  begin: (options) => new fields.Session(options),
  site,
  scene: fieldScene,
  pads: { aim: "aim", fold: "line", join: "split" },
  spotName: { aim: "העיגול של כמות המים", fold: "העיגול של הקיפול", join: "העיגול של ההצמדה" },
  actions,
  subjects: ["trees", "roads"],
  subjectName: fields.subjectName,
  stageOf: (subject) => (subject === "trees" ? "half" : "road"),
  say: {
    next: "לשדה הבא",
    back: "בחזרה לשדה",
    like: "פותרים יחד שדה דומה",
    found: (n) => `זהו! ${n} מנות מים`,
    also: "ככה עושים גם בשדה שלנו.",
    amount: "כמה מים",
    current: "השדה שבאמצע",
    send: "לשלוח את המים",
    flat: "השדות בתלת-ממד לא נפתחים במכשיר הזה, אז הם מופיעים בציור.",
  },
  Ground: ({ ground: g }) => (
    <FieldPlan
      field={g.field}
      grown={g.poured?.grown.flat()}
      mud={g.poured?.mud.flat()}
      marked={g.shown}
      beds={g.help.beds === "clear"}
      folded={g.folded}
      joined={g.joined}
    />
  ),
  Step: ({ together: t }) => {
    const step = t.steps[t.index];
    return (
      <FieldPlan
        field={t.field}
        // The first question of a field is about all of it, on both sides of the trees.
        whole={t.index === 0 && step?.shows.length === t.field.w * t.field.h}
        marked={step?.shows}
        grown={step ? [] : (t.steps.at(-1)?.shows ?? [])}
      />
    );
  },
  Answer: ({ item }) => <FieldPlan field={item} />,
};
const around: Around = { back: "geometry-areas" };
const kept: Kept<fields.Fields, fields.Ground> = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.round = undefined;
  kept.home = undefined;
};
export default function Game(props: GameProps<fields.FieldItem>) {
  return <Screen place={place} around={around} kept={kept} {...props} />;
}
