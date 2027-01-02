import type { Act, Task } from "@brainy/world/town";
import {
  Beside,
  type Choice,
  Choices,
  type Glows,
  hues,
  type MakePlay,
  Name,
  onGround,
  places,
  type Round,
  Sent,
  stoneAt,
  stoneOf,
  TimesHouse,
  Watch,
} from "@brainy/world/town/plays";
import { homes, keptOf, type Lit, SIDE, type State, sideOfTurn, soFar, Times } from "../logic";
import { CHOOSE, NEXT } from "./acts";
import { HOUSE } from "./drawings";
import { onePlace } from "./goal";
import { reach } from "./reach";
import { times as street } from "./times-street";
import { more, shown, words } from "./times-words";

/** A lamp, a tick, and on to the next one. */
const LIGHT: Act = {
  name: "להדליק",
  drawing:
    "M9 17.500h6M10 20.500h4M12 3.500a6 6 0 0 0-3.600 10.800c.700.600 1 1.300 1 2.200h5.200c0-.900.300-1.600 1-2.200A6 6 0 0 0 12 3.500z",
};
const WAYS = 3;
/** A jump is so many stones long: at a run, and from standing. */
const JUMPS = { run: 3, stand: 2 } as const;
/** How long it is told what a jump added, in seconds. */
const TOLD = 2.4;
/**
 * Where the three ways to know it lie: a few steps before whoever has just lit the house, and not right before them, or
 * they would hide the one in the middle.
 */
export const waysFrom = (x: number, z: number) => {
  const mid = Math.max(-2.6, Math.min(2.6, x + (x > 0 ? -1.4 : 1.4)));
  return [-2.75, 0, 2.75].map((a) => [mid + a, z - 3.5] as const);
};

const inside = (lit: Lit | null, r: number, c: number) => !!lit && r <= lit.floors && c <= lit.columns;
const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const tasks = street.packs[0]?.items ?? [];
  const game = new Times({ tasks, kept: keptOf(o.memory.read()), keep: (k) => o.memory.write(k) });
  const house = new TimesHouse(o.stage);
  const choices = new Choices(WAYS, o.color);
  const name = new Name("מדליקים את הבית", [0, 3.1, -3.2]);
  const beside = new Beside();
  const watch = new Watch(calm);
  scene.scene.add(choices.group, name.mesh, beside.mesh);
  scene.glows.push(choices.group, name.mesh, beside.mesh);

  let on = false;
  let seen: State | null = null;
  let said = "";
  const sent = new Sent(o.power);
  let time = 0;
  /** Somebody is on the board itself. */
  let stands = false;
  /** A jump over the board: from where, to where, and how long ago that was. */
  let jump: { from: Lit; to: Lit; t: number } | null = null;
  const none: readonly Choice[] = [];
  let ways: readonly Choice[] = none;
  let lie = waysFrom(0, 0);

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
      ...((s.shows && shown(s.task)[s.shows.step]) ?? words(s, stands, homes(s.task.windows).length)),
      act: s.phase === "done" ? NEXT : choosing ? CHOOSE : LIGHT,
      ready:
        !sent.going && (s.phase === "done" || (choosing ? here >= 0 && !s.tried.includes(here) : game.ready)),
      asks: {
        id: `${s.task.id}-${s.solved}-${choosing}`,
        missed: s.phase === "off" || s.phase === "unsure",
        hints: s.hints,
        more: game.more,
        example: s.phase !== "done",
        easier: game.hard,
        so: soFar(s),
      },
      ...(s.shows && { example: s.shows }),
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };

  /** What lies on the board. */
  const stones = (s: State): Glows => {
    const { under, house: lit, off, found, phase } = s;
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
      return null;
    };
  };
  const windows = (s: State): Glows => {
    const { house: lit, phase, ways: all, chosen, found } = s;
    const way = all[chosen ?? -1];
    if ((phase === "unsure" || phase === "done") && way && lit) return wayLights(way, lit);
    return (r, c) => {
      if (s.task.ask === "everywhere" && found.length && phase === "done")
        return inside(lit, r, c) ? { hue: hues.now, much: 1 } : null;
      if (inside(lit, r, c)) return { hue: s.off && over(s, r, c) ? hues.off : hues.now, much: 1 };
      if (s.off && missing(s, r, c)) return { hue: hues.off, much: 0.25 };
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
    if (s === seen) return;
    const fresh = seen?.house !== s.house || seen?.chosen !== s.chosen;
    const grows = s.phase !== "walk" || s.task.ask === "everywhere";
    house.stones(stones(s), seen?.under || !s.under ? undefined : (r, c) => (r + c) * 0.018);
    house.windows(windows(s), fresh && grows ? (r, c) => (r - 1) * 0.1 + (c - 1) * 0.018 : undefined);
    house.rounds(rounds(s));
    const to = s.phase === "walk" || s.phase === "off" ? s.under : s.house;
    house.say(to?.floors ?? 0, to?.columns ?? 0);
    house.tell(s.task.level === 0);
    if (s.phase === "why" || s.phase === "unsure") {
      if (seen?.ways !== s.ways || seen?.tried !== s.tried)
        ways = s.ways.map((w, i) => ({
          text: `${w.base.floors}×${w.base.columns}`,
          under: more(w.more),
          off: s.tried.includes(i),
        }));
    } else ways = none;
    choices.show(ways, lie, 1.2);
    seen = s;
  };
  /** Nobody is there: a light goes over the board again and again, so that one sees from afar where to go. */
  const call = () => {
    const wave = (time * 7) % 34;
    const [wide, much] = strong ? [5, 1] : [2.4, 0.8];
    house.stones((r, c) => {
      const d = Math.abs(20 - r + c * 0.6 - wave);
      return d < wide
        ? { hue: hues.now, much: calm ? 0 : much * (1 - d / wide) }
        : calm && (r === 1 || c === 1)
          ? { hue: hues.now, much: strong ? 1 : 0.6 }
          : null;
    });
  };
  /** Somebody walks about and doesn't get there, so the same light is wider and brighter for a moment. */
  let strong = false;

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
    ...onePlace(
      { id: street.id, name: street.title, drawing: HOUSE, at: [0, 1], sight: [0, 0.1, -1] },
      (on) => {
        strong = on;
      },
    ),
    facing: () => Math.PI,
    step(dt, at, cam, hint = 0) {
      time += dt;
      const stone = stoneOf(at.x, at.z);
      const choosing = game.state.phase === "why" || game.state.phase === "unsure";
      // From the board to the ways and back one stays in it, and a step beside them is no way out.
      const near = reach.times(on, at.x, at.z);
      const was = on;
      on = on
        ? near && (!!stone || choosing || game.state.phase === "done" || (at.z < 3.6 && Math.abs(at.x) < 6.9))
        : !!stone;
      if (was && !on) game.leave();
      sent.step(dt);
      if (on && !sent.going) game.step(stone);
      if (on !== was) {
        seen = null;
        o.onSound("tap");
      }
      const calls = !on || (!stone && !sent.going && game.state.phase === "walk");
      if (stands !== !!stone) {
        stands = !!stone;
        seen = null;
      }
      // They stay where they came up.
      if (!choosing || !ways.length) lie = waysFrom(at.x, at.z);
      if (on) show();
      if (calls) {
        if (was && !on) {
          seen = null;
          choices.show(none, lie, 1.2);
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
      watch.step(dt, on, house.shot(at.x, at.z, upright, choosing ? lie[1]?.[0] : undefined), cam);
      choices.step(dt, [at.x, at.z], Math.abs(Math.asin(Math.min(1, cam.position.y / 14))), calm);
      name.step((1 - watch.look) * (1 - hint), cam);
      // Where she stands, and never what it comes to: that is what one finds out.
      const { under, phase } = game.state;
      const walks = on && under && (phase === "walk" || phase === "off");
      // And after a jump what it added, which is a product too.
      if (jump) {
        jump.t += dt;
        const there = under && same(under, jump.to);
        if (jump.t > TOLD || (jump.t > 0.9 && !there)) jump = null;
      }
      const added = walks && jump && same(under, jump.to) ? sum(jump.from, jump.to) : null;
      beside.step(dt, added ?? (walks ? `${under.floors} × ${under.columns}` : null), at, cam);
      tell();
    },
    act() {
      const s = game.state;
      if (sent.going) return;
      if (s.shows) {
        game.example("on");
        o.onSound("place");
      } else if (s.phase === "done") {
        game.next();
        o.onSound("place");
      } else if (s.phase === "why" || s.phase === "unsure") {
        if (choices.here < 0 || s.tried.includes(choices.here)) return;
        game.explain(choices.here);
        ends();
      } else if (game.ready && s.under) {
        const { floors, columns } = s.under;
        sent.go(house.middle(floors, columns), () => {
          game.light();
          ends();
        });
      }
    },
    hint: () => game.hint(),
    example: (way) => game.example(way),
    easier: () => game.easier(),
    // Two stones from standing and three at a run, along the floors or along the columns. A longer jump nobody makes.
    leaps([x, z], turn, runs) {
      const from = stoneOf(x, z);
      const { phase } = game.state;
      if (!from || (phase !== "walk" && phase !== "off")) return null;
      const many = runs ? JUMPS.run : JUMPS.stand;
      const [a, b] = sideOfTurn(turn);
      const to = { floors: from.floors + b * many, columns: from.columns + a * many };
      if ([to.floors, to.columns].some((n) => n < 1 || n > SIDE)) return null;
      jump = { from, to, t: 0 };
      return [...stoneAt(to.floors, to.columns)];
    },
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      if (!to) return null;
      const way = choices.shown ? choices.tap(to) : null;
      if (way) return way;
      const stone = stoneOf(...to);
      return stone ? stoneAt(stone.floors, stone.columns) : null;
    },
    dispose() {
      sent.drop();
      house.dispose();
      choices.dispose();
      name.dispose();
      beside.dispose();
    },
  };
  function ends() {
    const { phase } = game.state;
    o.onSound(phase === "off" || phase === "unsure" ? "place" : "right");
    if (phase === "done") o.glad();
  }
};

export { street };
export default make;

const same = (a: Lit, b: Lit) => a.floors === b.floors && a.columns === b.columns;
/** What a jump did to the rectangle: 4 × 3 and then 4 × 3 more. */
export function sum(from: Lit, to: Lit): string {
  const more = {
    floors: to.floors - from.floors || to.floors,
    columns: to.columns - from.columns || to.columns,
  };
  const less = more.floors < 0 || more.columns < 0;
  const part = `${Math.abs(more.floors)} × ${Math.abs(more.columns)}`;
  return `${from.floors} × ${from.columns} ${less ? "−" : "+"} ${part}`;
}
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
