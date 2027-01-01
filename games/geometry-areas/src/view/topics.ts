import type { MenuTopic } from "@brainy/game-sdk";
import type { GroundOf, Kind, Round } from "../logic";
import type { Place } from "./place";

/** What was found. There is nothing to choose in it, so its sign opens it. */
export const bagTopic = (open: () => void): MenuTopic => ({
  id: "bag",
  name: "התיק",
  ask: "מה מצאת?",
  words: ["תיק", "אוסף", "דברים", "ילקוט", "bag"],
  items: [{ id: "open", name: "התיק שלי", note: "מה שמצאת בדרך", words: ["לראות", "open"], pick: open }],
});

/** What a place adds to the menu: which step to practise, and what a test is about. */
export function learnTopic<K extends Kind, G extends GroundOf<K>>(
  place: Place<K, G>,
  session: Round<K, G>,
): MenuTopic {
  const { course, test, flat } = session.state;
  const { stages, words } = session.lesson;
  const examine = {
    id: "test",
    name: "מבחן",
    note: "בלי רמזים",
    words: ["בחינה", "להיבחן", "test"],
    on: !!test,
    more: {
      ask: "על מה המבחן?",
      items: place.subjects.map((subject) => ({
        id: subject,
        name: place.subjectName[subject],
        on: test?.subject === subject,
        loses: place.say.current,
        pick: () => session.examine(subject),
      })),
    },
  };
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn"],
    ...(flat && { note: place.say.flat }),
    items: [
      {
        id: "practice",
        name: "אימון",
        note: "עם רמזים",
        words: ["להתאמן", "מתאמנים", "תרגול", "לתרגל", "practice"],
        on: !test,
        more: {
          ask: "באיזה שלב?",
          items: stages.map((stage) => ({
            id: stage,
            name: words.stageName[stage],
            on: !test && course.stage === stage,
            loses: place.say.current,
            pick: () => session.practice(stage),
          })),
        },
      },
      ...(place.subjects.length ? [examine] : []),
    ],
  };
}
