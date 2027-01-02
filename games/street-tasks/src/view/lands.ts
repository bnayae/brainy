import { Example, type Showing, show as showing } from "@brainy/game-sdk";
import type { Act, Task } from "@brainy/world/town";
import {
  BARE,
  type Choice,
  Choices,
  Countries,
  HILL,
  hereOf,
  landsTakes,
  type MakePlay,
  Mark,
  Name,
  onGround,
  type PlayCamera,
  pictureOf,
  Sent,
  SUN,
  Watch,
  withered,
  zOf,
} from "@brainy/world/town/plays";
import {
  type Ask,
  enough,
  harmOf,
  LATS,
  Lands,
  type LandsState,
  type Lat,
  landsKeptOf,
  type Plant,
  soFar,
  zeroAt,
} from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { EARTH } from "./drawings";
import { drawingOf } from "./lands-drawings";
import { lands as street } from "./lands-street";
import { hasLike, landsWords, underOf } from "./lands-words";
import { beside, reach } from "./reach";

const PLANT: Act = {
  name: "לשתול כאן",
  drawing:
    "M12 20.500V10M12 13.500c-3.600 0-6-2.200-6-6 3.800 0 6 2.200 6 6zM12 11c0-3.800 2.200-6.300 6-6.300 0 4-2.300 6.300-6 6.300zM6 20.500h12",
};
/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 1;
/** Who stands in a circle for so long has stopped there. */
const STOPS = 0.3;
/** So long one looks at what was planted before the next thing is asked, in seconds. */
const GROWS = 1.3;
/** From so far beside the way on one is somewhere else in the street. */
const ASIDE = 5;
/** So long the camera stays at a place when one goes on from it, in seconds. */
const GOES_ON = 0.7;
/** How steeply the camera looks down, so that the words on the ground are as high as they are wide. */
const tiltOf = ({ matrixWorld: { elements: e } }: PlayCamera) =>
  Math.asin(Math.min(1, Math.max(0, e[9] ?? 0)));

/** Where a question is asked: along the way, where one stands, at the earth in the sun, or at the mountain. */
type Where = "way" | "here" | "sun" | "hill";
const WHERE: Readonly<Record<Ask["is"], Where>> = {
  look: "way",
  beam: "sun",
  plant: "way",
  weather: "way",
  air: "here",
  grows: "here",
  bare: "here",
  cold: "sun",
  twice: "sun",
  half: "sun",
  freeze: "hill",
  like: "hill",
};
const WAY = LATS.map((lat) => [0, zOf(lat)] as const);

export { street };
export const takes = landsTakes;
const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const game = new Lands({
    tasks: street.packs[0]?.items ?? [],
    kept: landsKeptOf(o.memory.read()),
    keep: (k) => o.memory.write(k),
  });
  const world = new Countries(o.stage, o.light);
  const choices = new Choices(LATS.length, o.color).low();
  const name = new Name(street.title, [0, 4, 0], 1);
  const beams = ["0°", "60°"].map((text, i) => new Mark(text, world.names[i] ?? [0, 0, 0], 0.9));
  const heights = [0, 1, 2].map(() => new Mark("", [0, 0, 0], 0.8));
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  const marks = [name, ...beams, ...heights].map((m) => m.mesh);
  scene.scene.add(world.group, world.glows, choices.group, ...marks);
  scene.glows.push(world.glows, choices.group, ...marks);

  let on = false;
  /** The camera shows what is asked, and for how long it still does when one goes on. */
  let held = false;
  let still = 0;
  let near = false;
  let shown: LandsState | null = null;
  let said = "";
  let fresh = 0;
  /** What lives where it was planted, and how long one still looks at it. */
  let planted: { here: number; left: number } | null = null;
  let at = { x: 0, z: 0 };
  /** The latitude where one stands or has just answered. */
  let lat: Lat = 0;
  /** In which circle one stands, and for how long. */
  let stands = -1;
  let stood = 0;
  const stop = () => (stood > STOPS ? stands : -1);
  /** The place where one has stopped, as long as it is asked about places. */
  const stopped = (): Lat | null => {
    const { ask } = game.state;
    const i = stop();
    return ask.is === "look" || ask.is === "plant" || ask.is === "beam" ? (ask.of[i] ?? null) : null;
  };

  const where = (): Where => WHERE[game.state.ask.is];
  /** Where one goes for what is asked now, or null along the way. */
  const goal = (): readonly [x: number, z: number] | null => {
    const w = where();
    if (w === "way") return null;
    if (w === "here") return hereOf(lat)[1] ?? null;
    return (w === "sun" ? SUN : HILL).circles[1] ?? null;
  };
  const far = (): string | null => {
    if (near) return null;
    const w = where();
    return w === "sun" ? "הולכים אל כדור הארץ" : w === "hill" ? "הולכים אל ההר" : `חוזרים ל-${lat}°`;
  };
  /** Another question that one looks at step by step, while one's own waits. */
  const shows = new Example<{ name: string; text: string }>();
  let looked = 0;
  let plant: readonly [Lat, Plant] | undefined;
  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { here } = choices;
    const done = s.phase === "done";
    const looks = s.ask.is === "look" || s.ask.is === "beam";
    const goes = enough(s);
    const one = shows.now;
    const task: Task = one
      ? { ...one, act: NEXT, ready: true, example: shows.page }
      : {
          ...landsWords(s, far(), here >= 0 && !s.tried.includes(here), near ? stopped() : null),
          // As long as one only looks, the way on waits until one has seen enough.
          act: done || looks ? NEXT : s.ask.is === "plant" ? PLANT : CHOOSE,
          ready:
            !sent.going &&
            !planted &&
            fresh <= 0 &&
            (done || goes || (near && here >= 0 && !s.tried.includes(here))),
          asks: {
            id: `${s.task.id}-${s.solved}-${s.ask.is}`,
            missed: s.phase === "unsure",
            hints: s.hints,
            more: game.more,
            example: !done && !planted && hasLike(s.ask),
            easier: game.hard,
            so: soFar(s),
          },
        };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };

  const choicesOf = ({ ask, tried, phase }: LandsState): Choice[] =>
    phase === "done"
      ? []
      : ask.of.map((it, i) => {
          const off = tried.includes(i);
          const under = underOf(ask, i);
          if (["look", "beam", "plant", "weather", "like"].includes(ask.is)) return { text: `${it}°`, off };
          if (ask.is === "grows") return { draw: pictureOf(o.stage, ask.of[i] ?? "fir"), off };
          const draw = drawingOf(
            ask.is === "air" ? (ask.of[i] ?? "") : ask.is === "cold" ? (ask.of[i] ?? "") : "",
          );
          if (draw) return { draw, under, off };
          if (ask.is === "freeze" || ask.is === "twice") return { text: `${it}`, under, off };
          // Words that say it all stand in the circle.
          return { text: under, off };
        });
  const show = () => {
    const s = game.state;
    if (s === shown) return;
    const was = shown;
    shown = s;
    const { ask, phase } = s;
    const chose = s.chosen;
    const w = where();
    // What was planted stands there, and shows whether it can live there.
    if (ask.is === "plant" && phase === "unsure" && chose !== null && chose !== was?.chosen) {
      const to = ask.of[chose] ?? 0;
      const harm = harmOf(ask.plant, to);
      const frozen = harm === "cold" || harm === "ice" || harm === "short";
      world.plant(to, ask.plant, harm && (frozen ? withered.frozen : withered.dry));
    } else if (was && was.ask !== ask && !(was.ask.is === "plant" && ask.is === "air")) world.clear();
    if ("lat" in ask) lat = ask.lat;
    if (was && was.ask !== ask && !(was.phase === "done")) fresh = FRESH;

    const peak = ask.is === "freeze" ? ask.of : [];
    // What grows where is what is asked now, so nothing of it is there yet.
    if (s.task !== was?.task && ask.is === "weather") world.close();
    if (phase === "done" && "lat" in ask) world.open(ask.lat);
    world.answers(w === "here" && phase !== "done" ? lat : null);
    world.show({
      // One sends the beam oneself at first. Then, as long as it is asked about, it goes there and back.
      sun: w !== "sun" ? null : ask.is === "beam" ? 0 : "sweep",
      lines: ask.is === "like" ? [ask.high] : peak,
      pick: ask.is === "freeze" && chose !== null ? chose : ask.is === "like" ? 0 : -1,
      snow: ask.is === "like" ? zeroAt(ask.warm) : BARE,
    });
    heights.forEach((m, i) => {
      const km = ask.is === "like" ? (i ? undefined : ask.high) : peak[i];
      m.write(km === undefined ? "" : `${km} ק״מ`);
      if (km !== undefined) m.move(Countries.height(km));
    });
    if (was && was.ask === ask && was.tried === s.tried && was.phase === phase) return;
    const spot = w === "way" ? WAY : w === "here" ? hereOf(lat) : (w === "sun" ? SUN : HILL).circles;
    const turn = w === "sun" ? SUN.side : w === "hill" ? HILL.side : 0;
    choices.show(choicesOf(s), spot, w === "way" ? 1.3 : 1.1, turn);
  };
  show();

  const ends = () => {
    const { phase, ask } = game.state;
    const went = phase === "done" || ask !== shown?.ask;
    o.onSound(went ? "right" : "tap");
    if (went) o.glad();
  };
  const sideNow = () => {
    const to = goal();
    if (!to) return 0;
    if (near) return where() === "sun" ? SUN.side : where() === "hill" ? HILL.side : 0;
    // Until one is there, the camera looks to where one has to go.
    return Math.atan2(at.x - to[0], at.z - to[1]);
  };

  let shownLike: typeof import("./lands-like").shownLike | null = null;
  let gone = false;
  const turn = (way: Showing) => {
    const was = shows.on;
    if (gone || sent.going || planted || (!was && way !== "open")) return;
    if (!shownLike) {
      const { ask } = game.state;
      // What an example says comes only now. Whoever went on meanwhile isn't called back to it.
      import("./lands-like").then(
        (m) => {
          shownLike = m.shownLike;
          if (on && game.state.ask === ask) turn(way);
        },
        () => {},
      );
      return;
    }
    const likeOf = shownLike;
    showing(shows, way, () => {
      const like = likeOf(game.state.ask, looked++);
      plant = like?.plant;
      return like?.says ?? [];
    });
    if (!was && shows.on) game.helped();
    // What one sees at the end of it really grows there.
    if (plant && shows.page?.step === 2) world.plant(...plant, null);
    else if (plant) world.clear();
    o.onSound("tap");
  };

  return {
    get on() {
      return on;
    },
    get loose() {
      return on && !held;
    },
    get side() {
      return sideNow();
    },
    /** All along the way, so it is where the way is nearest. */
    get goals() {
      const z = Math.max(-24, Math.min(20, at.z));
      return [{ id: street.id, name: street.title, drawing: EARTH, at: [0, z], sight: [0, 0.1, z] } as const];
    },
    calls(id) {
      choices.calls = id === street.id ? "all" : -1;
    },
    facing: () => sideNow() + Math.PI,
    step(dt, { x, z }, cam, hint = 0) {
      at = { x, z };
      const was = on;
      const w = where();
      const to = goal();
      near =
        w === "sun" || w === "hill"
          ? beside(w, near, x, z)
          : !to || Math.hypot(x - to[0], z - to[1]) < (near ? 5.6 : 4.6);
      on = reach.countries(on, x, z) || ((w === "sun" || w === "hill") && near);
      if (was && !on) {
        if (shows.on) turn("close");
        if (planted) world.clear();
        planted = null;
        game.leave();
      }
      if (on && !was) o.onSound("tap");
      sent.step(dt);
      fresh -= dt;
      if (planted) {
        planted.left -= dt;
        if (planted.left <= 0) {
          game.choose(planted.here);
          planted = null;
        }
      }
      const { here } = choices;
      stood = here === stands ? stood + dt : 0;
      stands = here;
      const place = on && near ? stopped() : null;
      if (place !== null) {
        const { ask, open } = game.state;
        if (ask.is === "beam") world.shine(place);
        else world.open(place);
        if (!open.includes(place)) game.visit(stop());
        if (!open.includes(place) && ask.is !== "plant") o.onSound("place");
      }
      show();
      const up = cam.aspect < 1;
      const shot =
        w === "sun"
          ? Countries.sun(up)
          : w === "hill"
            ? Countries.hill(up)
            : w === "here"
              ? Countries.here(lat, x, up)
              : Countries.way(x, z, up);
      // Whoever walks there may look beside the way, but whoever is on it sees only what is asked.
      world.balloons(!on && Math.abs(x) > ASIDE);
      world.step(dt);
      // On the way from one place to another one looks where one likes. The camera comes when one stays in a circle.
      still = here >= 0 ? (stood > STOPS ? GOES_ON : still) : still - dt;
      held = on && near && (w !== "way" || still > 0);
      watch.step(dt, held, shot, cam);
      choices.step(dt, [x, z], tiltOf(cam), calm);
      name.move([0, 3.6, Math.max(-20, Math.min(20, z) - 7)]);
      name.step(on ? 0 : (1 - watch.look) * (1 - hint), cam);
      for (const m of beams) m.step(w === "sun" ? watch.look : 0, cam);
      for (const m of heights) m.step(w === "hill" ? watch.look : 0, cam);
      tell();
    },
    act() {
      const { here } = choices;
      if (shows.on) return turn("on");
      if (sent.going || planted || fresh > 0) return;
      const s = game.state;
      if (s.phase === "done") {
        game.next();
        o.onSound("place");
        return;
      }
      if (enough(s)) {
        game.ask();
        o.onSound("place");
        return;
      }
      if (!near || here < 0 || s.tried.includes(here)) return;
      const { ask } = s;
      if (ask.is === "look" || ask.is === "beam") return;
      if (ask.is !== "plant") {
        game.choose(here);
        ends();
        return;
      }
      const to = ask.of[here] ?? 0;
      sent.go(Countries.aim(to, !harmOf(ask.plant, to)), () => {
        const grows = ask.plant;
        if (harmOf(grows, to)) {
          game.choose(here);
          ends();
          return;
        }
        // The light goes out, and it grows. Only then the next thing is asked, so nothing covers it.
        world.plant(to, grows, null);
        o.onSound("right");
        o.glad();
        planted = { here, left: GROWS };
      });
    },
    hint: () => game.hint(),
    example: (way) => turn(way),
    easier() {
      if (shows.on || planted || sent.going) return;
      game.easier();
      o.onSound("tap");
    },
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && choices.tap(to);
    },
    dispose() {
      gone = true;
      sent.drop();
      world.dispose();
      choices.dispose();
      for (const m of [name, ...beams, ...heights]) m.dispose();
    },
  };
};
export default make;
