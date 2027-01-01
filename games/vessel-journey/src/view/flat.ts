import type { Event, Journey, Part, State } from "../logic";

export interface Step {
  name: string;
  /** What happens when it is pressed. */
  does: readonly Event[];
}
/** The same way without the 3D: what one can do now, as buttons. What one sees there is told here in words. */
export function stepsOf(s: State, turns: Journey["turns"]): Step[] {
  const fork = (at: 0 | 1, right: Part, wrong: Part): Step[] =>
    (["left", "right"] as const).map((side) => {
      const good = turns[at] === side;
      return {
        name: `${side === "left" ? "שמאלה" : "ימינה"}: ${good ? "הרבה" : "מעט"} ניצוצות`,
        does: [{ kind: "part", id: good ? right : wrong }],
      };
    });
  const on = (...does: Event[]): Step[] => [{ name: "לשחות הלאה", does }];
  switch (s.moment) {
    case "swim":
      return on({ kind: "fork", id: "trunk" });
    case "first":
      return fork(0, "near", "nearNot");
    case "nearer":
      return on({ kind: "fork", id: "near" });
    case "second":
      return fork(1, "small", "smallNot");
    case "lost":
      return on({ kind: "again", id: s.part === "nearNot" ? "trunk" : "near" });
    case "narrow":
      return on({ kind: "part", id: "venule" });
    case "place":
    case "missed":
      return on({ kind: "beside", yes: true });
    case "beside":
      return [{ name: "להיאחז בדופן", does: [{ kind: "doing", doing: "hold" }] }];
    case "hold":
      return [
        {
          name: "להידחק החוצה",
          does: [
            { kind: "open", much: 1 },
            { kind: "doing", doing: "through" },
            { kind: "doing", doing: "out" },
          ],
        },
      ];
    default:
      return [];
  }
}
