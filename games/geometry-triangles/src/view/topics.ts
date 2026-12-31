import type { MenuTopic } from "@brainy/game-sdk";
import type { How, Session } from "../logic";

/** What this game adds to the menu: what one does now, and how one answers. */
export function learnTopic(session: Session, ways: [How, string, string][]): MenuTopic {
  const { screen, round, flat } = session.state;
  const at = (stage: "practice" | "test") => screen !== "learn" && round.stage === stage;
  return {
    id: "learn",
    name: "לימוד",
    ask: "מה עושים עכשיו?",
    words: ["ללמוד", "learn"],
    ...(flat && { note: "הרחוב התלת-ממדי לא נפתח במכשיר הזה, אז המשימות מופיעות בציור." }),
    items: [
      {
        id: "show",
        name: "הדגמה",
        note: "רואים איך מבדילים",
        words: ["להדגים", "להסביר", "לומדים", "שיעור", "demo"],
        on: screen === "learn",
        pick: () => session.learn(),
      },
      {
        id: "practice",
        name: "אימון",
        note: "עם רמזים",
        words: ["להתאמן", "מתאמנים", "תרגול", "לתרגל", "practice"],
        on: at("practice"),
        loses: "הסיבוב שבאמצע",
        pick: () => session.begin("practice"),
      },
      {
        id: "test",
        name: "מבחן",
        note: "בלי רמזים",
        words: ["בחינה", "להיבחן", "test"],
        on: at("test"),
        loses: "הסיבוב שבאמצע",
        pick: () => session.begin("test"),
      },
      ...(flat
        ? []
        : [
            {
              id: "how",
              name: "איך עונים",
              note: ways.find((w) => w[0] === session.how)?.[1],
              more: {
                ask: "איך עונים?",
                items: ways.map(([id, name, note]) => ({
                  id,
                  name,
                  note,
                  on: session.how === id,
                  pick: () => session.setHow(id),
                })),
              },
            },
          ]),
    ],
  };
}
