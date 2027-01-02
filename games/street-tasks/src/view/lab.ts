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
  labBeside,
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
import { CellTopic } from "./cell";
import { CopyTopic } from "./copy";
import { FLASK } from "./drawings";
import { onePlace } from "./goal";
import { JellyTopic, SWAP } from "./jelly";
import type { KinTopic } from "./kin";
import { KIN_SIGN } from "./kin-sign";
import { laboratory as street } from "./lab-street";
import { labWords } from "./lab-words";
import { Opening } from "./opening";
import { atLab } from "./reach";
import { SunTopic } from "./sun";
import type { Topic } from "./topic";

const OPEN: Act = { name: "לבחור בזה", drawing: "M4.500 12.500l5 5L19.500 7" };
const GUESS: Act = { name: "לנחש ולראות", drawing: "M4.500 12.500l5 5L19.500 7" };
const BACK: Act = { name: "לבחור משהו אחר", drawing: "M9 7L4 12l5 5M4.500 12H15a5 5 0 0 1 0 10" };
/** What lies under the feet means something else now, so a second press that came too fast chooses nothing. */
const FRESH = 0.6;
const FIRST = { name: "מה עושים במעבדה?", text: "עומדים על עיגול ובוחרים" };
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
/** Whoever sits before the glass, and what one can change there. */
const PERSON: Choice = {
  draw: lined(
    "M12 3.500a4.500 4.500 0 1 0 0 9a4.500 4.500 0 0 0 0-9",
    "M4 21c0-4.500 3.500-6.500 8-6.500s8 2 8 6.500",
  ),
  under: "דמות",
};
/** Drops of what gives colour: many, or few. */
const drop = (x: number, y: number) =>
  `M${x} ${y}c2 2.800 3.200 4.400 3.200 6a3.200 3.200 0 0 1-6.400 0c0-1.600 1.200-3.200 3.200-6z`;
/** Where the five lie in two rows, before the glass: to the right, and towards whoever looks. */
const ROWS: readonly (readonly [number, number])[] = [
  [-1.75, 2.1],
  [0, 2.1],
  [1.75, 2.1],
  [-0.7, 4.3],
  [1.2, 4.3],
];
const GUESSING = "guess";
const GUESSES: readonly Choice[] = [
  { draw: lined(drop(12, 1.5), drop(6.5, 12), drop(17.5, 12)), under: "יותר" },
  { draw: lined(drop(12, 7.5)), under: "פחות" },
];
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

/** So many letters changed on somebody show that each of them moves it a little. */
const CHANGED = 3;

const make: MakePlay = (o) => {
  const { calm, scene } = o.stage;
  const at = GARDEN_LAB;
  const tasks = street.packs[0]?.items ?? [];
  const game = new Lab(tasks);
  const lab = new Laboratory(o.stage, at, o.light);
  const choices = new Choices(5, o.color);
  choices.gap = -0.2;
  choices.broad = 1.95;
  const way = new Choices(1, o.color);
  const [nx, nz] = labAt(at, 0, 0);
  const name = new Name(street.title, [nx, 8.5, nz], 1);
  const watch = new Watch(calm);
  const sent = new Sent(o.power);
  const cell = new CellTopic(calm);
  const jelly = new JellyTopic(lab, calm);
  const copy = new CopyTopic(calm);
  const sun = new SunTopic(calm);
  const opening = new Opening(calm);
  const deep: Topic[] = [cell, jelly, copy, sun, opening];
  /** What each of them is called in the content. The opening is only a word before the rest. */
  const named = new Map<Topic, string>([
    [cell, "cell"],
    [jelly, "jelly"],
    [copy, "copy"],
    [sun, "melanin"],
  ]);
  lab.group.add(opening.thing.group);
  const own = [
    lab.group,
    cell.thing.group,
    jelly.thing.group,
    copy.thing.group,
    sun.thing.group,
    choices.group,
    way.group,
    name.mesh,
    ...lab.marks.map((m) => m.mesh),
  ];
  scene.scene.add(...own);
  scene.glows.push(...own);
  /** First what there is to do, and then what one can change on whoever sits there. */
  const first = [cell.sign, PERSON, jelly.sign, copy.sign, KIN_SIGN];
  const person = [...tasks.map(({ id }) => DRAWN[id]), sun.sign];
  const returns: readonly Choice[] = [{ draw: lined("M9 5L4 10l5 5M4.500 10H15a5 5 0 0 1 0 10h-3") }];
  const nobody: readonly Choice[] = [];
  /** Who is close to whom has pictures of its own, and is loaded when somebody comes near. */
  let kin: KinTopic | null = null;
  let gone = false;
  const bring = async () => {
    if (kin) return;
    try {
      const { KinTopic } = await import("./kin");
      if (gone || kin) return;
      kin = new KinTopic(calm);
      deep.push(kin);
      named.set(kin, "kin");
      lab.group.add(kin.thing.group);
    } catch {
      // No way to it just now: the next time that somebody comes near.
    }
  };

  let on = false;
  let near = false;
  let open = "";
  /** One chose whoever sits there, and not yet what to change. */
  let chose = false;
  const topic = () => deep.find((t) => t.on);
  let shown: LabState | null = null;
  /** What lies in the circles. */
  let lies: readonly Choice[] = [];
  let said = "";
  let words = labWords(game.state);
  let fresh = 0;
  /** The way back came to where one stands and chose something. It leads nowhere until one stepped off. */
  let under = false;
  /** The picture is lower than it is wide. */
  let low = false;
  let tiles: { key: string; all: readonly Choice[] } = { key: "", all: [] };
  let who: SitterName | null = null;
  /** The letters that one can change now, or all that one can choose from. It is the same thing until they change. */
  const tilesOf = ({ task, letters }: LabState): readonly Choice[] => {
    if (!task) return chose ? person : first;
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
    const now = topic();
    if (way.here >= 0) return under ? { act: now?.act ?? OPEN, ready: false } : { act: BACK, ready: true };
    if (now) return { act: now.act, ready: now.ready(here) };
    if (!s.task) return { act: OPEN, ready: here >= 0 && (lies[here] !== KIN_SIGN || !!kin) };
    if (s.asks) return { act: GUESS, ready: here >= 0 };
    if (s.task.places.length > 1) return { act: SWAP, ready: here >= 0 };
    return { act: SWAP, ready: here >= 0 && s.task.places[0]?.letters[here] !== s.letters[0] };
  };
  /** How it goes, for whoever listens around the game. Nothing is wrong here, so only the end of a thing is told. */
  const soFar = (s: LabState) => {
    const now = topic();
    const at = now ? named.get(now) : s.task?.id;
    return at ? { wrong: 0, right: 0, over: now ? now.over : s.changes >= CHANGED, at } : undefined;
  };
  const tell = () => {
    if (!on || (!said && watch.look < WORDS_COME)) {
      if (said) o.onTask(null);
      said = "";
      return;
    }
    const s = game.state;
    const now = topic();
    const { act, ready } = does();
    // It is said when it is seen, and not while the light is still on its way up.
    if (!lab.rises) words = now?.words() ?? (s.task || chose ? labWords(s) : FIRST);
    const task: Task = {
      ...words,
      act,
      aside: true,
      amount: now?.amount,
      points: now?.points,
      steps: now?.steps,
      ready: ready && !sent.going && fresh <= 0,
      asks: {
        id: `${open}-${s.visits}`,
        missed: false,
        hints: now?.hints ?? s.hints,
        so: soFar(s),
      },
    };
    const key = JSON.stringify(task);
    if (key === said) return;
    said = key;
    o.onTask(task);
  };
  /** Where words lie under two or three circles, the way back lies beside them. Between four of them there is room for it. */
  const aside = (now: string) => [sun.sign.under, KIN_SIGN.under, GUESSING].includes(now);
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
    const own = topic();
    const all = own?.circles ?? (s.asks ? GUESSES : tilesOf(s));
    if (all === lies) return;
    lies = all;
    const now = own?.sign.under ?? (s.asks ? GUESSING : s.task?.id) ?? (chose ? "person" : "");
    // The way back lies beside the circles that have words under them.
    // What there is to do at first is five things: in two rows upright, and on its side in one, as far as the bench.
    const five = all.length > 4;
    const places = five
      ? all.map((_, i) => labAt(at, ...(low ? ([1.25 * i - 2.13, 3.55] as const) : (ROWS[i] ?? [0, 0]))))
      : labRow(at, all.length, aside(now) ? 0.4 : 0);
    const big = all.length > 3 ? 0.64 : 0.7;
    choices.show(all, places, big, at.turn, five && low ? 1.1 : choices.broad * big);
    if (now === open) return;
    open = now;
    fresh = FRESH;
    const back = aside(now) ? labBeside(at) : labBack(at);
    // Another list each time, or it would stay where it was.
    way.show(now ? [...returns] : nobody, [back], 0.5, at.turn);
  };
  show();

  return {
    get on() {
      return on;
    },
    ...onePlace(
      { id: street.id, name: street.title, drawing: FLASK, at: labAt(at, 0, 5), sight: [nx, 2, nz] },
      (on) => {
        choices.calls = on ? "all" : -1;
      },
    ),
    side: at.turn,
    facing: () => at.turn + Math.PI,
    step(dt, { x, z }, cam, hint = 0) {
      const was = on;
      on = atLab(on, x, z);
      if (was && !on) {
        game.leave();
        for (const t of deep) t.leave();
      }
      if (on && !was) o.onSound("tap");
      const close = near;
      near = Math.hypot(x - nx, z - nz) < WAKES;
      if (near && !close) void bring();
      if (near && !who) invite("eyes");
      sent.step(dt);
      fresh -= dt;
      if (low !== cam.aspect > 1) {
        low = !low;
        // The same circles lie elsewhere now.
        lies = nobody;
        choices.show(nobody, []);
      }
      show();
      watch.step(dt, on, lab.shot(x, z, cam.aspect < 1), cam);
      for (const c of [choices, way]) c.step(dt, [x, z], 0.45, calm);
      if (fresh <= 0 && way.here < 0) under = false;
      const s = game.state;
      const { here } = choices;
      const many = (s.task?.places.length ?? 0) > 1;
      // While one guesses, the letter that one guesses about is the one that is meant.
      const meant = s.asks ? s.asks.at : many ? here : 0;
      const place = s.task?.places[meant];
      const where = place && on ? `כרומוזום ${place.chromosome}` : "";
      const letter = on && s.task ? meant : -1;
      const away = deep.some((t) => t.covers);
      lab.step(dt, { near, on, here: letter, right: fromLab(at, x, z)[0], away }, [where, watch.look], cam);
      for (const t of deep) t.step(dt, { on, strip: watch.look, low: cam.aspect > 1, here });
      name.step(Math.max(0, 1 - watch.look / NAME_GONE) * (1 - hint), cam);
      tell();
    },
    act() {
      const { act, ready } = does();
      if (!ready || sent.going || fresh > 0) return;
      const { here } = choices;
      const now = topic();
      const enter = (id: LabTask["id"]) => {
        chose = true;
        game.open(id);
        invite(id);
      };
      if (act === OPEN) {
        const id = chose ? tasks[here]?.id : undefined;
        if (id) enter(id);
        else if (chose) sun.open();
        else if (here === 1) {
          chose = true;
          // Whoever heard what DNA is, here or at the jellyfish, goes straight on.
          if (!opening.over && !jelly.knows) opening.open();
        } else [cell, null, jelly, copy, kin][here]?.open();
        under = true;
        o.onSound("place");
      } else if (act === BACK) {
        // One step back: from what one changes to what else there is, and from there to the beginning.
        if (game.state.asks) game.unask();
        else if (game.state.task) game.back();
        else if (now) {
          now.back();
          if (now === opening) chose = false;
        } else chose = false;
        o.onSound("place");
      } else if (now) {
        const leads = now.press(here, sent, o.onSound);
        if (!leads) return;
        now.back();
        enter(leads);
      } else {
        const { task, asks } = game.state;
        const i = asks?.at ?? ((task?.places.length ?? 0) > 1 ? here : 0);
        if (game.wonders(i)) {
          game.ask(i);
          o.onSound("tap");
          return;
        }
        sent.go(lab.aim(i), () => {
          if (asks) game.guess(here === 0);
          else game.swap(i);
          lab.changed(i);
          o.onSound("right");
        });
      }
    },
    turn: (by) => topic()?.turn?.(by) ?? 0,
    hint: () => (topic() ?? game).hint(),
    point: (id) => topic()?.point?.(id),
    tap(x, y, cam) {
      const to = onGround(x, y, cam);
      return to && (choices.tap(to) ?? way.tap(to));
    },
    dispose() {
      sent.drop();
      lab.dispose();
      cell.thing.dispose();
      jelly.dispose();
      opening.thing.dispose();
      gone = true;
      kin?.thing.dispose();
      copy.thing.dispose();
      sun.thing.dispose();
      choices.dispose();
      way.dispose();
      name.dispose();
    },
  };
};
export default make;
