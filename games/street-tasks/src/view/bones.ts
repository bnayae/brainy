import type { Act, Task } from "@brainy/world/town";
import { type MakePlay, Mark, Watch } from "@brainy/world/town/plays";
import { BONE_HINTS, type Body, Bones } from "../logic";
import { NEXT } from "./acts";
import { bones as street } from "./bones-street";
import { bonesWords } from "./bones-words";
import { BONE } from "./drawings";
import { onePlace } from "./goal";
import { reach } from "./reach";

export { street };

const AGAIN: Act = {
  name: "שוב, מההתחלה",
  drawing: "M4 12a8 8 0 1 1 2.500 5.800M4 12l-2-2.500M4 12l2.800-1.800",
};
const HERE: Act = { name: "לעמוד על העצם", drawing: "M12 3v11M7.500 9.500L12 14l4.500-4.500M4 19.500h16" };
type Point = [number, number, number];
const shot = (from: Point, to: Point, fov: number) => ({ from, to, fov });
/** Each body from where one sees its bones, and everybody together. In a tall picture one stands further away. */
const SHOTS = {
  person: {
    wide: shot([2.2, 3.6, -8.6], [5.6, 4.4, -17.7], 50),
    tall: shot([3.2, 3.6, -6.4], [6.7, 4.2, -17.7], 46),
  },
  dog: {
    wide: shot([-3, 3.3, -8.4], [-6.6, 3.5, -17.2], 42),
    tall: shot([-2.4, 3.6, -5.6], [-7.1, 3.7, -17.2], 58),
  },
  bat: {
    wide: shot([0.6, 6.4, 0.6], [0, 14.3, -13.4], 36),
    tall: shot([0.6, 6.4, 0.6], [0, 14.3, -13.4], 74),
  },
  all: {
    wide: shot([0, 4.4, 5.4], [0, 8.9, -17], 50),
    tall: shot([0, 4.2, 8.6], [0, 8.6, -17], 72),
  },
} as const satisfies Record<Body, unknown>;
/**
 * In seconds: so long one sees the person before the next bone is looked for, and so long one sees the bone in everybody
 * before one looks at whom the words are about. And so far one walks until that is over, in metres.
 */
const [LOOKS, TOGETHER, WALKS] = [2.6, 2.4, 0.5];

const make: MakePlay = (o) => {
  const { calm, scene, bones } = o.stage;
  const all = street.packs[0]?.items ?? [];
  const game = new Bones(all);
  const name = new Mark(street.title, [2.6, 1.75, -6.4], 0.66);
  const watch = new Watch(calm);
  scene.scene.add(name.mesh);
  scene.glows.push(name.mesh);

  let on = false;
  let shown: unknown = null;
  let said = "";
  /** What the camera looks at now, how long still, and where one stood then. */
  let look: { at: Body; left: number; x: number; z: number } | null = null;
  /** For so long still everybody is seen together. */
  let together = 0;
  const at = { x: 0, z: 0 };

  const tell = () => {
    if (!on) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const task: Task = {
      ...bonesWords(s, game.many),
      act: s.phase === "ask" ? HERE : s.phase === "over" ? AGAIN : NEXT,
      ready: s.phase !== "ask",
      asks: {
        id: `${s.task.id}-${s.found}`,
        missed: !!s.other,
        hints: s.hints,
        more: s.hints < BONE_HINTS,
        example: s.phase === "ask",
        so: { wrong: s.other ? 1 : 0, right: s.found, over: s.phase === "over", at: s.task.id },
      },
      ...(s.shows && { act: NEXT, ready: true, asks: undefined, example: s.shows }),
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  /** In the person the bone that is asked for always stands out: who doesn't know its name sees where it is. */
  const show = () => {
    const s = game.state;
    if (s === shown) return;
    shown = s;
    if (s.phase === "over") bones?.show(null);
    else if (s.phase === "found") bones?.show(s.task.id, "all");
    else bones?.show(s.task.id, "one", s.shows?.step === 2 ? s.task.plate[0] : undefined);
  };

  return {
    get on() {
      return on;
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: BONE, at: [3.4, -4.9], sight: [0, 0.1, -9.6] },
      (on) => {
        bones?.call(on);
      },
    ),
    side: 0,
    loose: true,
    facing: () => null,
    step(dt, { x, z }, cam, hint = 0) {
      const was = on;
      [at.x, at.z] = [x, z];
      on = reach.body(on, x, z);
      if (was && !on) game.leave();
      if (on && !was) o.onSound("tap");
      if (on && game.stand(bones?.under(x, z) ?? null, dt)) {
        o.onSound("right");
        o.glad();
        look = { at: "all", left: Number.POSITIVE_INFINITY, x, z };
        together = TOGETHER;
      }
      show();
      if (look) {
        look.left -= dt;
        together -= dt;
        if (game.state.phase === "found" && together < 0) look.at = game.state.task.shows[game.state.told];
        if (!on || look.left < 0 || Math.hypot(x - look.x, z - look.z) > WALKS) look = null;
      }
      const to = SHOTS[look?.at ?? "person"][cam.aspect < 1 ? "tall" : "wide"];
      watch.step(dt, !!look, to, cam);
      const far = Math.hypot(x, z + 9.6);
      name.step(on ? 0 : (1 - hint) * Math.min(1, Math.max(0, (17 - far) / 3)), cam);
      tell();
    },
    act() {
      if (game.state.shows) return game.example("on");
      const { phase } = game.state;
      if (phase === "ask") return;
      game.next();
      o.onSound("place");
      together = 0;
      look =
        game.state.phase === "ask"
          ? { at: "person", left: LOOKS, ...at }
          : game.state.phase === "over"
            ? null
            : look;
    },
    hint() {
      game.hint();
      if (game.state.phase === "ask" && game.state.hints === 1) look = { at: "person", left: LOOKS, ...at };
    },
    example(way) {
      game.example(way);
      o.onSound("tap");
      const { shows } = game.state;
      // First one sees where it is in the person, and then one looks at the plate.
      look =
        shows?.step === 0 || shows?.step === 1
          ? { at: "person", left: Number.POSITIVE_INFINITY, ...at }
          : null;
    },
    tap: () => null,
    dispose() {
      bones?.show(null);
      name.dispose();
    },
  };
};
export default make;
