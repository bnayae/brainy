import type { CardSet } from "@brainy/game-sdk";
import picture from "./sea.webp";

/** The card of the sea of monsters, for whoever passed the whirlpool. */
export default {
  id: "sea",
  title: "ים המפלצות",
  cards: [
    {
      id: "sea/strait",
      title: "ים המפלצות",
      text: "כריבדיס בולעת את הים ונושפת אותו, ומולה סקילה עם שישה ראשים.",
      did: "מצאתם את הסדר, ועברתם בדיוק בזמן.",
      picture,
      face: { x: 0.5, y: 0.5, zoom: 1.6 },
      tall: [18, 88],
      wide: [37, 84],
      back: {
        title: "מה שחוזר, אפשר לחזות",
        say: "כריבדיס בולעת, נחה ונושפת, ושוב מההתחלה. מי שמכיר את הסדר יודע מתי יש לו מספיק זמן לעבור.",
        paint: () => import("./sea"),
        more: [
          {
            name: "מחזור",
            icon: "M19 12a7 7 0 1 1-2.200-5.100M17.500 3v4.200h-4.200",
            side: "left",
            title: "מה זה מחזור?",
            say: "החלקים באים באותו סדר ובאותם זמנים. כשהכול מתחיל שוב מאותו מקום, נגמר מחזור אחד.",
            paint: () => import("./sea").then((m) => ({ ...m, default: m.again })),
          },
          {
            name: "בטבע",
            icon: "M3 9c3-3 6 3 9 0s6 3 9 0M3 15c3-3 6 3 9 0s6 3 9 0",
            side: "left",
            title: "גם בים האמיתי",
            say: "במצר מסינה שבאיטליה הזרם מתהפך בערך כל שש שעות. יורדי ים יכולים לדעת את זה מראש.",
          },
          {
            name: "הסיפור",
            icon: "M12 6.500C10 5 7 4.500 4 5v13c3-.500 6 0 8 1.500 2-1.500 5-2 8-1.500V5c-3-.500-6 0-8 1.500zM12 6.500v13",
            side: "right",
            title: "הסיפור של הומרוס",
            say: "הומרוס סיפר שכריבדיס בולעת את הים ונושפת אותו שלוש פעמים ביום.",
          },
        ],
      },
    },
  ],
  ties: [],
} satisfies CardSet as CardSet;
