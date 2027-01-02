import type { GameProps } from "@brainy/game-sdk";
import { stage, stageFiles } from "@brainy/world/yard";
import { type Floors, type Ground, isShape, made, Session, subjectName } from "../../logic";
import { sunflower } from "../fields/drawings";
import { type Around, type Kept, Screen } from "../Game";
import type { Place } from "../place";
import { actions } from "./drawings";
import { Outline } from "./Outline";
import { Plan } from "./Plan";
import { stageScene } from "./scene";

/** The rock stage: floors of tiles, and light. */
const place: Place<Floors, Ground> = {
  title: "רחבות האור",
  // Here the steps are only for whoever asks for them. The floors are made here, and those in the pack are examples.
  begin: ({ seen: _, ...options }) => new Session({ ...options, items: made() }),
  site: stage,
  scene: stageScene,
  pads: { aim: "aim", line: "line", split: "split", twin: "twin", shift: "shift" },
  spotName: {
    aim: "העיגול של כמות האור",
    line: "העיגול של השורות",
    split: "העיגול של החלוקה",
    twin: "העיגול של התאום",
    shift: "העיגול של החלק שזז",
  },
  actions,
  subjects: ["rect", "big", "corner", "shapes"],
  subjectName,
  stageOf: (subject) => (subject === "rect" ? "count" : subject === "shapes" ? "half" : subject),
  say: {
    next: "לרחבה הבאה",
    back: "בחזרה לרחבה",
    like: "פותרים יחד רחבה דומה",
    found: (n) => `זהו! ${n} אריחים`,
    also: "ככה עושים גם ברחבה שלנו.",
    amount: "כמה אור",
    current: "הרחבה שבאמצע",
    waits: "הרחבה שלך עוד מחכה לאור",
    flat: "הבמה התלת-ממדית לא נפתחת במכשיר הזה, אז הרחבות מופיעות בציור.",
  },
  Ground: ({ ground: g }) =>
    g.shape ? (
      <Outline
        shape={g.shape}
        tiles={g.help.tiles === "clear"}
        all={g.help.all}
        joined={g.joined}
        full={g.poured?.full}
        over={g.poured?.twin}
        spilled={g.poured?.twin ? [] : g.poured?.spilled}
        marked={g.shown}
      />
    ) : (
      <Plan
        floor={g.floor}
        lit={g.poured?.lit}
        spilled={g.poured?.spilled}
        marked={g.shown.length ? g.shown : g.counted}
        split={g.split}
        tiles={g.help.tiles === "edge" ? "edge" : g.help.tiles === "clear"}
        lengths={g.help.lengths}
      />
    ),
  Step: ({ together: t }) => {
    const step = t.steps[t.index];
    if (t.shape)
      return (
        <Outline shape={t.shape} joined={step?.joined} marked={step?.shows} full={step ? 0 : t.floor.h} />
      );
    return (
      <Plan
        floor={t.floor}
        split={t.split}
        marked={step?.shows}
        lit={step ? [] : (t.steps.at(-1)?.shows ?? [])}
      />
    );
  },
  Answer: ({ item }) => (isShape(item) ? <Outline shape={item} /> : <Plan floor={item} />),
  Reason: ({ item, reason: { point } }) =>
    isShape(item) ? (
      <Outline
        shape={item}
        marked={point.cells}
        joined={Number(!!point.whole)}
        over={point.whole}
        lengths={false}
      />
    ) : null,
  onStep: (round, x, y) => (round as Session).step(x, y),
};
const around: Around = {
  back: "geometry-triangles",
  onward: { id: "geometry-fields", drawing: sunflower },
};
const kept: Kept<Floors, Ground> = {};
/** For a test: as if the app was just opened. */
export const forget = () => {
  kept.round = undefined;
  kept.home = undefined;
};
/** What this place is made of, so that it can be brought ahead. */
export const files = stageFiles;

export default function Game(props: GameProps<Floors["item"]>) {
  return <Screen place={place} around={around} kept={kept} {...props} />;
}
