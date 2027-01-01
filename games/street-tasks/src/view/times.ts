import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  type Glows,
  hues,
  type MakePlay,
  Name,
  onGround,
  places,
  type Round,
  stoneAt,
  stoneOf,
  TimesHouse,
  Watch,
} from "@brainy/world/town/plays";
import { times as street } from "../index";
import { homes, keptOf, type Lit, type State, Times } from "../logic";
import { more, words } from "./times-words";

/** A lamp, a tick, and on to the next one. */
const LIGHT: Act = {
  name: "להדליק",
  drawing:
    "M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.700.600 1 1.300 1 2.200h5.200c0-.900.300-1.600 1-2.200A6 6 0 0 0 12 3.500z",
};
const CHOOSE: Act = { name: "לבחור בדרך הזאת", drawing: "M4.500 12.500l5 5L19.500 7" };
const NEXT: Act = { name: "הבא", drawing: "M19 12H5M11 6l-6 6 6 6" };
/** Where the three ways to know it lie, before the house. */
const WAYS = [-5.1, -1.4, 2.3].map((x) => [x, -12.3] as const);
/** The longest that the light is on its way to the house, in seconds. */
const LATE = 1.6;

const inside = (lit: Lit | null, r: number, c: number) => !!lit && r <= lit.floors && c <= lit.columns;
const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const tasks = street.packs[0]?.items ?? [];
  const game = new Times({ tasks, kept: keptOf(o.memory.read()), keep: (k) => o.memory.write(k) });
  const house = new TimesHouse(o.stage);
  const choices = new Choices(WAYS.length, o.color);
  const name = new Name("מדליקים את הבית", [0, 3.1, -3.2]);
  const watch = new Watch(calm);
  scene.scene.add(choices.group, name.mesh);
  scene.glows.push(choices.group, name.mesh);

  let on = false;
  let shown: State | null = null;
  let said = "";
  /** The light is on its way to the house, and for how long it is waited for. */
  let sent: { left: number } | null = null;
  let time = 0;
  /** Somebody is on the board itself. */
  let stands = false;
  const none: readonly Choice[] = [];
  let ways: readonly Choice[] = none;

  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const choosing = s.phase === "why" || s.phase === "unsure";
    const here = choices.here;
    const task: Task = {
      ...words(s, stands, homes(s.task.windows).length, game.helps),
      act: s.phase === "done" ? NEXT : choosing ? CHOOSE : LIGHT,
      ready: !sent && (s.phase === "done" || (choosing ? here >= 0 && !s.tried.includes(here) : game.ready)),
      asks: {
        id: `${s.task.id}-${s.solved}-${choosing}`,
        missed: s.phase === "off" || s.phase === "unsure",
        hints: s.hints,
      },
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };

  /** What lies on the board. */
  const stones = (s: State): Glows => {
    const { under, house: lit, off, found, phase, hints } = s;
    const { from, to } = game.helps;
    const walking = phase === "walk" || phase === "off";
    return (r, c) => {
      const i = found.findIndex((f) => f.floors === r && f.columns === c);
      if (i >= 0) return { hue: places[i % places.length] ?? hues.more, much: 1 };
      if (!walking) return inside(lit, r, c) ? { hue: hues.now, much: 0.35 } : null;
      if (s.task.ask === "everywhere" && under)
        return under.floors === r && under.columns === c
          ? { hue: hues.now, much: 1 }
          : inside(under, r, c)
            ? { hue: hues.now, much: 0.3 }
            : null;
      if (inside(under, r, c))
        return { hue: phase === "off" && over(s, r, c) ? hues.off : hues.now, much: 1 };
      if (phase === "off" && off && missing(s, r, c)) return { hue: hues.off, much: 0.28 };
      if (hints > 0 && inside(from, r, c)) return { hue: hues.more, much: 0.55 };
      if (hints > 2 && inside(to, r, c)) return { hue: hues.more, much: 0.28 };
      return null;
    };
  };
  const windows = (s: State): Glows => {
    const { house: lit, phase, ways: all, chosen, found, hints } = s;
    const way = all[chosen ?? -1];
    if ((phase === "unsure" || phase === "done") && way && lit) return wayLights(way, lit);
    const { from } = game.helps;
    return (r, c) => {
      if (s.task.ask === "everywhere" && found.length && phase === "done")
        return inside(lit, r, c) ? { hue: hues.now, much: 1 } : null;
      if (inside(lit, r, c)) return { hue: s.off && over(s, r, c) ? hues.off : hues.now, much: 1 };
      if (s.off && missing(s, r, c)) return { hue: hues.off, much: 0.25 };
      if (!lit && hints > 0 && inside(from, r, c)) return { hue: hues.more, much: 0.75 };
      return null;
    };
  };
  const rounds = (s: State): Round[] => {
    if (s.task.ask === "everywhere")
      return s.found.map((f, i) => ({ ...f, hue: places[i % places.length] ?? hues.more }));
    const way = s.ways[s.chosen ?? -1];
    if (way && (s.phase === "unsure" || s.phase === "done")) return [{ ...way.base, hue: hues.now }];
    if (s.off?.whole && s.house) {
      const { of, many } = s.off.whole;
      const to = { ...s.house, [of]: s.house[of] - many };
      return [{ ...to, hue: hues.now }];
    }
    return [];
  };
  /** The house and the board show what has changed, floor after floor, so that one sees how many there are. */
  const show = () => {
    const s = game.state;
    if (s === shown) return;
    const fresh = shown?.house !== s.house || shown?.chosen !== s.chosen;
    const grows = s.phase !== "walk" || s.task.ask === "everywhere";
    house.stones(stones(s), shown?.under || !s.under ? undefined : (r, c) => (r + c) * 0.018);
    house.windows(windows(s), fresh && grows ? (r, c) => (r - 1) * 0.1 + (c - 1) * 0.018 : undefined);
    house.rounds(rounds(s));
    const to = s.phase === "walk" || s.phase === "off" ? s.under : s.house;
    house.say(to?.floors ?? 0, to?.columns ?? 0);
    house.tell(s.task.level === 0);
    if (s.phase === "why" || s.phase === "unsure") {
      if (shown?.ways !== s.ways || shown?.tried !== s.tried)
        ways = s.ways.map((w, i) => ({
          text: `${w.base.floors}×${w.base.columns}`,
          under: more(w.more),
          off: s.tried.includes(i),
        }));
    } else ways = none;
    choices.show(ways, WAYS);
    shown = s;
  };
  /** Nobody is there: a light goes over the board again and again, so that one sees from afar where to go. */
  const call = () => {
    const wave = (time * 7) % 34;
    house.stones((r, c) => {
      const d = Math.abs(20 - r + c * 0.6 - wave);
      return d < 2.4
        ? { hue: hues.now, much: calm ? 0 : 0.8 * (1 - d / 2.4) }
        : calm && (r === 1 || c === 1)
          ? { hue: hues.now, much: 0.6 }
          : null;
    });
  };

  let called = 0;
  house.windows(() => null);
  show();
  return {
    get on() {
      return on;
    },
    get side() {
      return 0;
    },
    facing: () => Math.PI,
    step(dt, at, cam) {
      time += dt;
      const stone = stoneOf(at.x, at.z);
      const choosing = game.state.phase === "why" || game.state.phase === "unsure";
      // From the board to the ways and back one stays in it, and a step beside them is no way out.
      const near = Math.abs(at.x) < 7 && at.z > -15.5 && at.z < 4;
      const was = on;
      on = on
        ? near && (!!stone || choosing || game.state.phase === "done" || (at.z < 3.6 && Math.abs(at.x) < 6.9))
        : !!stone;
      if (was && !on) game.leave();
      if (sent) {
        sent.left -= dt;
        if (sent.left < 0) lands(sent);
      }
      if (on && !sent) game.step(stone);
      if (on !== was) {
        shown = null;
        o.onSound("tap");
      }
      const calls = !on || (!stone && !sent && game.state.phase === "walk");
      if (stands !== !!stone) {
        stands = !!stone;
        shown = null;
      }
      if (on) show();
      if (calls) {
        if (was && !on) {
          shown = null;
          choices.show(none, WAYS);
          house.rounds([]);
          house.say(0, 0);
        }
        called += dt;
        if (called > 0.07) {
          called = 0;
          call();
        }
      }
      house.step(dt);
      const upright = cam.aspect < 1;
      watch.step(dt, on, house.shot(at.x, at.z, upright, choosing), cam);
      choices.step(dt, [at.x, at.z], Math.abs(Math.asin(Math.min(1, cam.position.y / 14))), calm);
      name.step(1 - watch.look, cam);
      tell();
    },
    act() {
      const s = game.state;
      if (sent) return;
      if (s.phase === "done") {
        game.next();
        o.onSound("place");
      } else if (s.phase === "why" || s.phase === "unsure") {
        if (choices.here < 0 || s.tried.includes(choices.here)) return;
        game.explain(choices.here);
        ends();
      } else if (game.ready && s.under) {
        const { floors, columns } = s.under;
        const mine = { left: LATE };
        sent = mine;
        void o.power(house.middle(floors, columns)).then(
          () => lands(mine),
          () => lands(mine),
        );
      }
    },
    hint: () => game.hint(),
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      if (!to) return null;
      const way = choices.shown ? choices.tap(to) : null;
      if (way) return way;
      const stone = stoneOf(...to);
      return stone ? stoneAt(stone.floors, stone.columns) : null;
    },
    dispose() {
      sent = null;
      house.dispose();
      choices.dispose();
      name.dispose();
    },
  };
  function lands(what: typeof sent) {
    if (!what || sent !== what) return;
    sent = null;
    game.light();
    ends();
  }
  function ends() {
    const { phase } = game.state;
    o.onSound(phase === "off" || phase === "unsure" ? "place" : "right");
    if (phase === "done") o.glad();
  }
};
export default make;

/** A window that is too much: the columns or the floors that are over, or else the last ones. */
function over({ house, off, task }: State, r: number, c: number): boolean {
  if (!house || !off || off.by <= 0) return false;
  if (off.whole)
    return off.whole.of === "columns"
      ? c > house.columns - off.whole.many
      : r > house.floors - off.whole.many;
  return (r - 1) * house.columns + c > task.windows;
}
/** A window that is missing. */
function missing({ house, off }: State, r: number, c: number): boolean {
  if (!house || !off?.whole || off.by >= 0) return false;
  const n = -off.whole.many;
  return off.whole.of === "columns"
    ? r <= house.floors && c > house.columns && c <= house.columns + n
    : c <= house.columns && r > house.floors && r <= house.floors + n;
}
/** What one knew in one colour, and what was added or taken away in another. What is over or missing is seen by itself. */
function wayLights({ base, more, along }: State["ways"][number], lit: Lit): Glows {
  return (r, c) => {
    const known = inside(base, r, c);
    if (more < 0) {
      const last = along === "floor" ? r === base.floors : c === base.columns;
      return known ? (last ? { hue: hues.off, much: 0.3 } : { hue: hues.now, much: 1 }) : null;
    }
    if (known) return { hue: hues.now, much: 1 };
    const [across, up] = along === "floor" ? [c, r - base.floors] : [r, c - base.columns];
    const each = along === "floor" ? base.columns : more === 2 * base.floors ? base.floors : more;
    if (up < 1 || across > each || (up - 1) * each + across > more) return null;
    return { hue: inside(lit, r, c) ? hues.more : hues.off, much: 1 };
  };
}
