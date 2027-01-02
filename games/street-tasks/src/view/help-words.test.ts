import { describe, expect, test } from "vitest";
import {
  type Ask,
  Bones,
  fitOf,
  fits,
  GLOW_HINTS,
  Glow,
  GONE,
  HALVES,
  Helix,
  homesOf,
  INTRO,
  KINDS,
  LATS,
  Lands,
} from "../logic";
import bones from "../packs/body-bones.json" with { type: "json" };
import helix from "../packs/garden-helix.json" with { type: "json" };
import lands from "../packs/lands-grow.json" with { type: "json" };
import { bonesWords } from "./bones-words";
import { helixWords } from "./garden-words";
import { jelly } from "./jelly-street";
import { jellyWords } from "./jelly-words";
import { shownLike } from "./lands-like";
import { hasLike, helps, underOf } from "./lands-words";
import { readable } from "./teaches";

const tasks = <A>(pack: unknown) => (pack as { items: A[] }).items;
const kept = (at: number) => ({ at, run: 0, lately: [] as string[] });
type HelixTasks = ConstructorParameters<typeof Helix>[0]["tasks"];
type LandsTasks = ConstructorParameters<typeof Lands>[0]["tasks"];

describe("the help teaches, and never says what is right", () => {
  test("at the ladder of the DNA", () => {
    const all = tasks<HelixTasks[number]>(helix);
    for (const task of all) {
      const game = new Helix({ tasks: [task, ...all], kept: kept(task.level), keep() {}, random: () => 0 });
      expect(game.state.task.id).toBe(task.id);
      const looks = (right: readonly string[]) => {
        const own = game.state;
        while (game.more) {
          game.hint();
          const words = helixWords(game.state);
          readable(words);
          for (const r of right) expect(words.text).not.toContain(r);
        }
        for (let i = 0; i < 5; i++) {
          game.example("open");
          const { state } = game;
          expect(state.shows).toMatchObject({ step: 0, of: 3 });
          expect(state.task.id).not.toBe(task.id);
          const said: string[] = [];
          for (let k = 0; k < 3; k++) {
            const words = helixWords(game.state);
            readable(words);
            said.push(`${words.name} ${words.text}`);
            // Nothing can be done in it but to look.
            game.send(0);
            game.choose(0);
            if (k < 2) game.example("on");
          }
          expect(game.state.shows?.step).toBe(2);
          for (const r of right) expect(said.join(" ")).not.toContain(r);
          game.example("on");
          expect(game.state).toMatchObject({
            task,
            phase: own.phase,
            left: own.left,
            right: own.right,
            at: own.at,
          });
        }
      };
      if (task.ask === "changed") {
        const at = [...task.strand].findIndex((h, i) => h !== task.now[i]);
        looks([`זוג ${at + 1}`]);
        game.choose(at);
      } else {
        while (game.state.phase === "fill") {
          const mine = game.state.left[game.state.at];
          if (!mine) throw new Error("Nothing waits");
          // The pair of the one that waits, and how many teeth it has.
          looks([`${mine} מול`, `מול ${mine}`, `${HALVES[mine].teeth} שיניים`]);
          game.send(KINDS.indexOf(fitOf(mine)));
        }
        const [first] = game.state.left.slice(-GONE);
        looks([`${first} מול`]);
      }
      game.easier();
      expect(game.state.task.level).toBe(Math.max(0, task.level - 1));
    }
  });
  test("along the way from the equator to the pole", () => {
    const all = tasks<LandsTasks[number]>(lands);
    const seen = new Set<string>();
    const right = (ask: Ask) => ask.of.flatMap((_, i) => (fits(ask, i) ? [i] : []));
    for (const task of all)
      for (const dice of [0, 0.5, 0.99]) {
        const game = new Lands({
          tasks: [task, ...all],
          kept: kept(task.level),
          keep() {},
          random: () => dice,
        });
        for (let k = 0; k < 9 && game.state.phase !== "done"; k++) {
          const { ask } = game.state;
          seen.add(ask.is);
          const is = right(ask);
          const answers = is.map((i) => underOf(ask, i) || `${ask.of[i]}°`);
          if (ask.is === "freeze") answers.splice(0, 9, `${ask.of[is[0] ?? 0]} ק״מ`);
          if (ask.is === "twice") answers.splice(0, 9, "פי 2");
          for (const hint of helps(ask)) {
            readable({ name: "דוגמה", text: hint });
            // The two ends of the earth are told only together, as they are for every place.
            for (const a of answers)
              if (!(hint.includes("0° הוא") && hint.includes("90° הוא")))
                expect(` ${hint}`, ask.is).not.toContain(` ${a}`);
          }
          for (let i = 0; i < 4; i++) {
            const like = shownLike(ask, i);
            expect(!!like).toBe(hasLike(ask));
            if (["look", "beam", "cold"].includes(ask.is)) {
              expect(like).toBeNull();
              continue;
            }
            expect(like?.says, ask.is).toHaveLength(3);
            for (const words of like?.says ?? []) readable(words);
            const last = like?.says[2]?.name ?? "";
            for (const a of answers) expect(last, `${ask.is}: ${last}`).not.toContain(` ${a}`);
            if (ask.is === "plant" && like?.plant) expect(homesOf(ask.plant)).not.toContain(like.plant[0]);
          }
          if (ask.is === "look" || ask.is === "beam") {
            LATS.forEach((_, i) => {
              game.visit(i);
            });
            game.ask();
          } else game.choose(is[0] ?? 0);
        }
        expect(game.state.phase).toBe("done");
      }
    expect(seen.size).toBeGreaterThan(8);
  });
  test("in the hall of bones and in the jellyfish", () => {
    const all = tasks<ConstructorParameters<typeof Bones>[0][number]>(bones);
    const game = new Bones(all);
    while (game.state.phase !== "over") {
      const { task } = game.state;
      for (let i = 0; i < 4; i++) game.hint();
      expect(bonesWords(game.state, all.length).text).not.toContain("הלוח");
      for (let i = 0; i < 4; i++) {
        game.example("open");
        for (let k = 0; k < 3; k++) {
          const { state } = game;
          expect(state.task.id).not.toBe(task.id);
          readable(bonesWords(state, all.length));
          // Whoever stands on the right one meanwhile hasn't found it.
          expect(game.stand(task.plate[0] ?? "", 9)).toBe(false);
          game.example("on");
        }
        expect(game.state.task).toBe(task);
      }
      game.stand(task.plate[0] ?? "", 9);
      while (game.state.phase === "found") game.next();
    }
    const item = jelly.packs[0]?.items[0];
    if (!item) throw new Error("There is no jellyfish");
    const glow = new Glow(item);
    for (let i = 0; i < INTRO; i++) glow.on();
    for (let i = 0; i < GLOW_HINTS; i++) {
      glow.hint();
      expect(jellyWords(glow).text).not.toContain("עיגול");
    }
  });
});
