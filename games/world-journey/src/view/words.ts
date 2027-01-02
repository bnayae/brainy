import { type Point, places, type Session, type State, type Step, speeds, type Vehicle } from "../logic";

/** What it is called, how one goes with it, and which one it is among others. */
export const vehicles: Record<Vehicle, { name: string; by: string; the: string; goes: string }> = {
  ship: { name: "אונייה", by: "באונייה", the: "האונייה", goes: "להפליג" },
  train: { name: "רכבת", by: "ברכבת", the: "הרכבת", goes: "לנסוע" },
  car: { name: "מכונית", by: "במכונית", the: "המכונית", goes: "לנסוע" },
};
const number = new Intl.NumberFormat("en-US");
export const km = (n: number) => `${number.format(n)} ק״מ`;
export const days = (n: number) =>
  n === 1 ? "יום אחד" : n === 2 ? "יומיים" : n <= 10 ? `${n} ימים` : `${n} יום`;
const name = (place: keyof typeof places) => places[place].name;
/** A country is said by its own name, and every other place by that of its town. */
const names = { reykjavik: "איסלנד", yokohama: "יפן", "port-said": "מצרים" } as Record<string, string>;
export const placeName = (place: keyof typeof places) => names[place] ?? name(place);

/** How long it takes, as one works it out. */
export const sum = (way: { by: Vehicle; km: number; days: number }) =>
  `${number.format(way.km)} לחלק ל-${number.format(speeds[way.by])}`;

export const points: Record<Point, { name: string; drawing: string; side: "left" | "right" }> = {
  speed: {
    name: "מהירות",
    drawing: "M4 17a8 8 0 1 1 16 0M12 17l4-6M4 17h2M18 17h2M12 9v1.500",
    side: "right",
  },
  sea: {
    name: "הדרך בים",
    drawing:
      "M3 9c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0M3 15c2-1.600 4-1.600 6 0s4 1.600 6 0 4-1.600 6 0",
    side: "left",
  },
  days: {
    name: "ימים",
    drawing: "M5 6h14v13H5zM5 10h14M9 4v3M15 4v3M9 14h.1M12 14h.1M15 14h.1",
    side: "left",
  },
};

interface Said {
  title: string;
  text: string;
}
function pointSaid(id: Point, { trip, choices }: State): Said {
  if (id === "speed")
    return {
      title: "כמה עוברים ביום?",
      text: `אונייה ומכונית עוברות במסע ${speeds.ship} ק״מ ביום, ורכבת ${number.format(speeds.train)}.`,
    };
  if (id === "sea")
    return choices.length > 1
      ? {
          title: "למה האונייה מקיפה?",
          text: "היבשת חוסמת את הים. האונייה יורדת דרומה ועוברת בתעלת פנמה.",
        }
      : { title: "למה רק אונייה?", text: `בין ${placeName(trip.at)} לאיסלנד יש רק ים.` };
  const last = trip.legs.at(-1);
  const way = trip.legs.find((l) => l.to === "san-francisco") ?? last;
  return {
    title: "איך סופרים ימים?",
    text: way
      ? `מחלקים את הדרך במה שעוברים ביום. מ${placeName(way.from)} לכאן: ${sum(way)} הם ${days(way.days)}.`
      : "מחלקים את הדרך במה שעוברים ביום.",
  };
}
function exampleSaid({ other, step, counts }: Step): Said {
  const title = `דוגמה: מ${placeName(other.from)} ל${placeName(other.to)}`;
  const all = other.ways;
  const best = all.at(-1) as (typeof all)[number];
  if (step === 0)
    return {
      title,
      text: counts
        ? `${km(best.km)} ${vehicles[best.by].by}, ${speeds[best.by]} בכל יום.`
        : `${all.map((w) => `${vehicles[w.by].by} ${km(w.km)}`).join(", ")}. מה מגיע קודם?`,
    };
  if (step === 1)
    return {
      title: "מחלקים במה שעוברים ביום",
      text: counts
        ? Array.from({ length: best.days }, (_, i) => number.format((i + 1) * speeds[best.by])).join(", ")
        : all.map((w) => `${vehicles[w.by].name}: ${sum(w)} הם ${w.days}`).join(". "),
    };
  const slow = all[0] as (typeof all)[number];
  return {
    title: counts ? `✓ ${days(best.days)}` : `✓ ${vehicles[best.by].the} מגיעה קודם`,
    text: counts
      ? `${sum(best)} הם ${best.days}. עכשיו תורך.`
      : speeds[best.by] === speeds[slow.by]
        ? "שתיהן עוברות אותו דבר ביום, ולכן הדרך הקצרה ניצחה. עכשיו תורך."
        : "היא עוברת יותר בכל יום. עכשיו תורך.",
  };
}
const hints = {
  choose: [
    "מסתכלים על שני דברים: כמה ארוכה הדרך, וכמה עוברים ביום.",
    "בכל עיגול כתוב האורך. מחלקים אותו במה שעוברים ביום.",
  ],
  count: ["כמה עוברים ביום אחד? ואחרי יומיים?", "מוסיפים יום ועוד יום, עד שמגיעים לאורך של כל הדרך."],
};

/** What stands over the picture now. `spot`: the vehicle whose circle one stands in. */
export function said(session: Session, state: State, spot: Vehicle | null): Said & { mood: "ask" | "right" } {
  const { phase, trip, choices, ride, last, point, tried, hints: asked, days: thought, missed } = state;
  const { plan } = trip;
  const step = session.example.now;
  if (step) return { ...exampleSaid(step), mood: step.step === 2 ? "right" : "ask" };
  if (point) return { ...pointSaid(point, state), mood: "ask" };
  const today = trip.legs.reduce((sum, l) => sum + l.days, 0);
  switch (phase) {
    case "opens":
      return {
        title: plan.title,
        text: `יום ${today}, ואנחנו ב${placeName(trip.at)}. מי שמגיע לאיסלנד עד יום ${session.latest} חוזר הביתה בזמן.`,
        mood: "ask",
      };
    case "choose": {
      const way = choices.find((c) => c.by === spot);
      const was = tried.find((t) => t.by === spot);
      return {
        title: `מ${placeName(trip.at)} לאיסלנד`,
        text: asked
          ? (hints.choose[asked - 1] ?? "")
          : way
            ? `${vehicles[way.by].by} ${km(way.km)} עד ${placeName(way.to)}.${was ? ` זה לקח ${days(was.days)}.` : ""}`
            : "איך חוצים את אמריקה הכי מהר?",
        mood: "ask",
      };
    }
    case "count": {
      const [way] = choices;
      if (!way) return { title: "", text: "", mood: "ask" };
      return {
        title: `מ${placeName(trip.at)} ל${placeName(way.to)}`,
        text: asked
          ? (hints.count[asked - 1] ?? "")
          : `${km(way.km)} ${vehicles[way.by].by}. כמה ימים זה ייקח?`,
        mood: "ask",
      };
    }
    case "rides": {
      if (!ride) return { title: "", text: "", mood: "ask" };
      const left = Math.ceil(ride.days - ride.gone);
      return {
        title: `${vehicles[ride.by].by}, יום ${ride.since + Math.floor(ride.gone)}`,
        text: `עוד ${days(left)} ל${placeName(ride.to)}`,
        mood: "ask",
      };
    }
    case "came":
      if (!last) return { title: "", text: "", mood: "ask" };
      return {
        title: `${placeName(last.to)}, יום ${today}`,
        text: session.counted
          ? missed
            ? `${sum(last)} הם ${days(last.days)}. חשבת ${thought}.`
            : `חשבת נכון: ${sum(last)} הם ${days(last.days)}.`
          : `${sum(last)} הם ${days(last.days)}.`,
        mood: session.counted && !missed ? "right" : "ask",
      };
    case "over": {
      const home = session.home;
      const late = home - plan.goal;
      if (late > 0)
        return {
          title: `נחזור הביתה ביום ${home}`,
          text: `זה ${days(late)} אחרי ${plan.goal}. איפה אפשר לקצר?`,
          mood: "ask",
        };
      return {
        title: `✓ נחזור הביתה ביום ${home}`,
        text: `${days(-late)} לפני הזמן. ${session.why ? `${vehicles[session.why].the} עוברת פי שניים ביום.` : ""}`,
        mood: "right",
      };
    }
  }
}
