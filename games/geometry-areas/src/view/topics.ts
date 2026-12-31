import type { MenuTopic } from "@brainy/game-sdk";
import { type Session, type Subject, stageName, stages, subjectName } from "../logic";

const subjects: Subject[] = ["rect", "corner"];

/** What this game adds to the menu: which step to practise, and what a test is about. */
export function learnTopic(session: Session): MenuTopic {
  const { course, test, flat } = session.state;
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn"],
    ...(flat && { note: "הבמה התלת-ממדית לא נפתחת במכשיר הזה, אז הרחבות מופיעות בציור." }),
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
            name: stageName[stage],
            on: !test && course.stage === stage,
            loses: "הרחבה שבאמצע",
            pick: () => session.practice(stage),
          })),
        },
      },
      {
        id: "test",
        name: "מבחן",
        note: "בלי רמזים",
        words: ["בחינה", "להיבחן", "test"],
        on: !!test,
        more: {
          ask: "על מה המבחן?",
          items: subjects.map((subject) => ({
            id: subject,
            name: subjectName[subject],
            on: test?.subject === subject,
            loses: "הרחבה שבאמצע",
            pick: () => session.examine(subject),
          })),
        },
      },
    ],
  };
}
