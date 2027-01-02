import {
  daysSoFar,
  endOf,
  type Place,
  type Point,
  places,
  type Session,
  type State,
  type Step,
  speeds,
  type Trip,
  type Vehicle,
  type Weather,
} from "../logic";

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
const names: Partial<Record<Place, string>> = {
  reykjavik: "איסלנד",
  yokohama: "יפן",
  "port-said": "מצרים",
  "dar-es-salaam": "טנזניה",
  callao: "פרו",
  rio: "ברזיל",
  brindisi: "איטליה",
  hirtshals: "דנמרק",
};
export const placeName = (place: keyof typeof places) => names[place] ?? name(place);

/** How long it takes, as one works it out. */
export const sum = (way: { by: Vehicle; km: number; speed?: number }) =>
  `${number.format(way.km)} לחלק ל-${number.format(way.speed ?? speeds[way.by])}`;
/** What the weather does, without any number: one sees it before one guesses. */
const weathers: Record<Weather["kind"], Partial<Record<Vehicle, string>>> = {
  wind: { ship: "רוח גבית בים" },
  snow: { train: "שלג על המסילה", car: "שלג על הכביש" },
};
const weatherSaid = (all: readonly Weather[]) =>
  all
    .flatMap((w) => weathers[w.kind][w.by] ?? [])
    .map((t, i) => (i ? `ו${t}` : `יש ${t}`))
    .join(" ");
/** What lies between two places: what one crosses, and why a ship goes another way. */
const forks: Record<string, { crosses: string; sea: string }> = {
  america: {
    crosses: "איך חוצים את אמריקה הכי מהר?",
    sea: "היבשת חוסמת את הים. האונייה יורדת דרומה ועוברת בתעלת פנמה.",
  },
  south: {
    crosses: "איך חוצים את דרום אמריקה הכי מהר?",
    sea: "היבשת חוסמת את הים. האונייה מקיפה את הקצה הדרומי של אמריקה.",
  },
};
export const forkAt = (at: Place, to: Place | undefined): keyof typeof forks =>
  [at, to].includes("callao") ? "south" : "america";
/** Why only a ship goes there. */
function onlySea(at: Place, to: Place): string {
  const ends = [at, to];
  // Between the two Americas there is a forest without any road.
  if (ends.includes("callao") && !ends.includes("yokohama")) return "אין כביש ואין מסילה שמחברים את כל הדרך.";
  return `בין ${placeName(at)} ל${placeName(to)} יש רק ים.`;
}
/** Nobody knows it, so it is no example. */
const small: readonly Place[] = ["seydisfjordur"];
const today = (trip: Trip) => daysSoFar(trip);

export const points: Record<Point, { name: string; drawing: string; side: "left" | "right" }> = {
  speed: {
    name: "מהירות",
    drawing: "M4 17a8 8 0 1 1 16 0M12 17l4-6M4 17h2M18 17h2M12 9v1.500",
    side: "right",
  },
  sea: {
    name: "הים",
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
function pointSaid(id: Point, { trip, choices, phase }: State): Said {
  if (id === "speed")
    return {
      title: "כמה עוברים ביום?",
      text: speedSaid(phase === "choose" ? (trip.plan.leg?.weather ?? []) : [], choices),
    };
  if (id === "sea")
    return choices.length > 1
      ? {
          title: "למה האונייה מקיפה?",
          text: forks[forkAt(trip.at, choices[0]?.to)]?.sea ?? "",
        }
      : { title: "למה רק אונייה?", text: onlySea(trip.at, choices[0]?.to ?? trip.at) };
  // One that was travelled, and that doesn't come out as the one that is asked.
  const way = [...trip.legs]
    .reverse()
    .find(
      (l) =>
        l.days > 2 &&
        !small.includes(l.from) &&
        !small.includes(l.to) &&
        !choices.some((c) => c.days === l.days),
    );
  return {
    title: "איך סופרים ימים?",
    text: way
      ? `מחלקים את הדרך במה שעוברים ביום. מ${placeName(way.from)} ל${placeName(way.to)}: ${sum(way)} הם ${days(way.days)}.`
      : "מחלקים את הדרך במה שעוברים ביום.",
  };
}
/** How far each of them goes in a day: first those that the weather changed, and why. */
function speedSaid(weather: readonly Weather[], choices: State["choices"]): string {
  const changed = weather.map(
    (w, i) =>
      `${weathers[w.kind][w.by]}: ${vehicles[w.by].name} ${number.format(w.speed)}${i ? "" : " ק״מ ביום"}.`,
  );
  const as = choices.map((c) => c.by).filter((v) => !weather.some((w) => w.by === v));
  if (!changed.length)
    return `אונייה ומכונית עוברות במסע ${speeds.ship} ק״מ ביום, ורכבת ${number.format(speeds.train)}.`;
  return [...changed, `${as.map((v) => `${vehicles[v].name} ${number.format(speeds[v])}`).join(", ")}.`].join(
    " ",
  );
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
    title: counts ? `${days(best.days)}` : `${vehicles[best.by].the} מגיעה קודם`,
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

const TIMES: Record<number, string> = { 2: "פי שניים", 4: "פי ארבעה" };
function whySaid(why: Session["why"]): string {
  if (!why) return "";
  const { the } = vehicles[why.by];
  return "short" in why
    ? `הדרך של ${the} היא הקצרה.`
    : `${the} עוברת ${TIMES[why.times] ?? "הרבה יותר"} ביום.`;
}

/** What stands over the picture now. `spot`: the vehicle whose circle one stands in. */
export function said(session: Session, state: State, spot: Vehicle | null): Said & { mood: "ask" | "right" } {
  const { phase, trip, choices, ride, last, point, tried, hints: asked, days: thought, missed } = state;
  const { plan } = trip;
  const step = session.example.now;
  if (step) return { ...exampleSaid(step), mood: step.step === 2 ? "right" : "ask" };
  if (point) return { ...pointSaid(point, state), mood: "ask" };
  const end = endOf(plan);
  switch (phase) {
    case "opens":
      return {
        title: plan.title,
        text: `יום ${today(trip)}, ואנחנו ב${placeName(trip.at)}. מי שמגיע ל${placeName(end)} עד יום ${session.latest} חוזר הביתה בזמן.`,
        mood: "ask",
      };
    case "choose": {
      const way = choices.find((c) => c.by === spot);
      const was = tried.find((t) => t.by === spot);
      return {
        title: `מ${placeName(trip.at)} ל${placeName(end)}`,
        text: asked
          ? (hints.choose[asked - 1] ?? "")
          : way
            ? `${vehicles[way.by].by} ${km(way.km)} עד ${placeName(way.to)}.${was ? ` זה לקח ${days(was.days)}.` : ""}`
            : [weatherSaid(plan.leg?.weather ?? []), forks[forkAt(trip.at, choices[0]?.to)]?.crosses]
                .filter(Boolean)
                .join(". "),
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
        title: `${placeName(last.to)}, יום ${today(trip)}`,
        text: session.counted
          ? missed
            ? `${sum(last)} הם ${days(last.days)}. חשבת ${thought}.`
            : `חשבת נכון: ${sum(last)} הם ${days(last.days)}.`
          : `${sum(last)} הם ${days(last.days)}.`,
        mood: session.counted && !missed ? "right" : "ask",
      };
    case "over": {
      const back = session.home;
      const late = back - plan.goal;
      const title = `נחזור הביתה ביום ${back}`;
      if (late > 0)
        return {
          title,
          text: `זה ${days(late)} אחרי ${plan.goal}. איפה אפשר לקצר?`,
          mood: "ask",
        };
      return {
        title,
        text: [late ? `${days(-late)} לפני הזמן.` : "בדיוק בזמן.", whySaid(session.why)].join(" ").trim(),
        mood: "right",
      };
    }
  }
}
