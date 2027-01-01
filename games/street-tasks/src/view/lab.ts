import type { Act, Task } from "@brainy/world/town";
import {
  type Choice,
  Choices,
  comesNext,
  fromLab,
  GARDEN_LAB,
  Laboratory,
  type LabShown,
  type Looks,
  labAt,
  labBack,
  labRow,
  lined,
  type MakePlay,
  Name,
  onGround,
  Sent,
  type SitterName,
  skinAt,
  TILES,
  Watch,
} from "@brainy/world/town/plays";
import { Lab, type LabState, type LabTask, melanin } from "../logic";
import { JELLY, JellyTopic, SWAP } from "./jelly";
import { laboratory as street } from "./lab-street";
import { labWords } from "./lab-words";
import { atLab } from "./reach";

const OPEN: Act = { name: "לבחור בזה", drawing: "M4.500 12.500l5 5L19.500 7" };
const BACK: Act = { name: "לבחור משהו אחר", drawing: "M9 7L4 12l5 5M4.500 12H15a5 5 0 0 1 0 10" };
/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 0.6;
/** The name over it goes before the words come, and they come when all that one can choose from is in the picture. */
const NAME_GONE = 0.45;
const WORDS_COME = 0.6;
/** So near somebody comes to sit before the glass, and the face is alive. */
const WAKES = 17;

const DRAWN: Record<LabTask["id"], Choice> = {
  eyes: {
    draw: lined(
      "M2.500 12s3.500-6 9.500-6 9.500 6 9.500 6-3.500 6-9.500 6-9.500-6-9.500-6z",
      "M12 9a3 3 0 1 0 0 6a3 3 0 0 0 0-6",
    ),
    under: "עיניים",
  },
  skin: {
    draw: lined(
      "M7 21.500c-2-2.500-3.500-5-4-7.500c-.200-1.300 1.500-1.900 2.300-.700l1.700 2.200V6.300a1.300 1.300 0 0 1 2.600 0V11V4.300a1.300 1.300 0 0 1 2.600 0V11V5a1.300 1.300 0 0 1 2.600 0v6.500V7.300a1.300 1.300 0 0 1 2.600 0V16c0 2.500-1 4.200-2 5.500",
    ),
    under: "עור",
  },
  hair: {
    draw: lined("M4 20v-8a8 8 0 0 1 16 0v8", "M8 20v-8a4 4 0 0 1 8 0v8", "M12 4.500v3"),
    under: "שיער",
  },
};
/** Who shows it well: the loose curls of one of them lie over the face, and on another skin they would look like stains. */
const SITS: Record<LabTask["id"], readonly SitterName[]> = {
  eyes: ["decoder", "builder"],
  skin: ["decoder", "builder"],
  hair: ["runner", "builder"],
};
const BROWN = "#7a4520";
const BLUE = "#5f9ad2";
const HAIR = ["#a98556", "#7a5a3e"] as const;

export { street };

/** What one sees of it: only what this is about changes, and the rest stays as it is on whoever sits there. */
function looksOf(s: LabState): Looks {
  const much = melanin(s);
  return {
    iris: s.task?.id === "eyes" ? (much ? BROWN : BLUE) : null,
    skin: s.task?.id === "skin" ? skinAt(1 - much) : null,
    hair: s.task?.id === "hair" ? HAIR[much ? 1 : 0] : null,
    close: s.task?.id === "eyes",
  };
}

const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const at = GARDEN_LAB;
  const tasks = street.packs[0]?.items ?? [];
  const game = new Lab(tasks);
  const lab = new Laboratory(o.stage, at, o.light);
  const choices = new Choices(4, o.color);
  const way = new Choices(1, o.color);
  const [nx, nz] = labAt(at, 0, 0);
  const name = new Name(street.title, [nx, 8.5, nz], 1);
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  const jelly = new JellyTopic(lab, calm);
  const own = [
    lab.group,
    jelly.thing.group,
    choices.group,
    way.group,
    name.mesh,
    ...lab.marks.map((m) => m.mesh),
  ];
  scene.scene.add(...own);
  scene.glows.push(...own);
  const topics = [...tasks.map(({ id }) => DRAWN[id]), JELLY];
  const returns: readonly Choice[] = [{ draw: lined("M9 5L4 10l5 5M4.500 10H15a5 5 0 0 1 0 10h-3") }];
  const nobody: readonly Choice[] = [];

  let on = false;
  let open = "";
  let shown: LabState | null = null;
  /** What lies in the circles. */
  let lies: readonly Choice[] = [];
  let said = "";
  let words = labWords(game.state);
  let fresh = 0;
  let tiles: { key: string; all: readonly Choice[] } = { key: "", all: [] };
  let who: SitterName | null = null;
  /** The letters that one can change now, or all that one can choose from. It is the same thing until they change. */
  const tilesOf = ({ task, letters }: LabState): readonly Choice[] => {
    if (!task) return topics;
    const key = `${task.id} ${letters}`;
    if (key !== tiles.key) {
      const one = task.places.length === 1 ? task.places[0] : undefined;
      tiles = { key, all: (one?.letters ?? letters).map((l): Choice => ({ draw: TILES[l] })) };
      if (one && lies.length === 2 && open === task.id) tiles.all = lies;
    }
    return tiles.all;
  };
  const invite = (id: LabTask["id"]) => {
    // Whoever already sits there stays for the first thing that one chooses.
    if (who && game.state.visits <= 1 && SITS[id].includes(who)) return;
    who = comesNext(SITS[id], who, o.color, Math.random);
    void lab.ask(who);
  };

  /** What a press would do where one stands. */
  const does = (): { act: Act; ready: boolean } => {
    const s = game.state;
    const { here } = choices;
    if (!s.task && !jelly.on) return { act: OPEN, ready: here >= 0 };
    if (way.here >= 0) return { act: BACK, ready: true };
    if (!s.task) return { act: jelly.act, ready: jelly.ready(here) && !lab.rises };
    if (s.task.places.length > 1) return { act: SWAP, ready: here >= 0 };
    return { act: SWAP, ready: here >= 0 && s.task.places[0]?.letters[here] !== s.letters[0] };
  };
  const tell = () => {
    if (!on || (!said && watch.look < WORDS_COME)) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const { act, ready } = does();
    // It is said when it is seen, and not while the light is still on its way up.
    if (!lab.rises) words = jelly.on ? jelly.words() : labWords(s);
    const task: Task = {
      ...words,
      act,
      aside: true,
      ready: ready && !sent.going && fresh <= 0,
      asks: {
        id: `${jelly.on ? "jelly" : (s.task?.id ?? "choose")}-${s.visits}`,
        missed: false,
        hints: jelly.on ? jelly.state.hints : s.hints,
      },
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  const show = () => {
    const s = game.state;
    if (s !== shown) {
      shown = s;
      const { task, letters } = s;
      const now: LabShown = {
        letters,
        apart: (task?.places.length ?? 0) > 1,
        looks: looksOf(s),
        shade: task?.id === "skin" ? 1 - melanin(s) : null,
      };
      lab.show(now);
    }
    const all = jelly.on ? jelly.circles : tilesOf(s);
    if (all === lies) return;
    lies = all;
    choices.show(all, labRow(at, all.length), all.length > 3 ? 0.64 : 0.7, at.turn);
    const now = jelly.on ? "jelly" : (s.task?.id ?? "");
    if (now === open) return;
    open = now;
    fresh = FRESH;
    way.show(now ? returns : nobody, [labBack(at)], 0.5, at.turn);
  };
  show();

  return {
    get on() {
      return on;
    },
    side: at.turn,
    facing: () => at.turn + Math.PI,
    step(dt, { x, z }, cam, hint = 0) {
      const was = on;
      on = atLab(on, x, z);
      if (was && !on) {
        game.leave();
        jelly.leave();
      }
      if (on && !was) o.onSound("tap");
      const near = Math.hypot(x - nx, z - nz) < WAKES;
      if (near && !who) invite("eyes");
      sent.step(dt);
      fresh -= dt;
      show();
      watch.step(dt, on, lab.shot(x, z, cam.aspect < 1), cam);
      for (const c of [choices, way]) c.step(dt, [x, z], 0.45, calm);
      const s = game.state;
      const { here } = choices;
      const far = (s.task?.places.length ?? 0) > 1;
      const place = s.task?.places[far ? here : 0];
      const where = place && on ? `כרומוזום ${place.chromosome}` : "";
      const letter = far ? here : on && s.task ? 0 : -1;
      const away = jelly.thing.covers;
      lab.step(dt, { near, on, here: letter, right: fromLab(at, x, z)[0], away }, [where, watch.look], cam);
      jelly.step(dt, { on, strip: watch.look, low: cam.aspect > 1 }, choices);
      name.step(Math.max(0, 1 - watch.look / NAME_GONE) * (1 - hint), cam);
      tell();
    },
    act() {
      const { act, ready } = does();
      if (!ready || sent.going || fresh > 0) return;
      const { here } = choices;
      if (act === OPEN) {
        const id = tasks[here]?.id;
        if (id) {
          game.open(id);
          invite(id);
        } else jelly.open();
        o.onSound("place");
      } else if (act === BACK) {
        game.back();
        jelly.back();
        o.onSound("place");
      } else if (jelly.on) {
        sent.go(jelly.aim(here), () => o.onSound(jelly.does(here) ? "right" : "tap"));
      } else {
        const i = (game.state.task?.places.length ?? 0) > 1 ? here : 0;
        sent.go(lab.aim(i), () => {
          game.swap(i);
          lab.changed(i);
          o.onSound("right");
        });
      }
    },
    hint: () => (jelly.on ? jelly.hint() : game.hint()),
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && (choices.tap(to) ?? way.tap(to));
    },
    dispose() {
      sent.drop();
      lab.dispose();
      jelly.thing.dispose();
      choices.dispose();
      way.dispose();
      name.dispose();
    },
  };
};
export default make;
