import { expect, test } from "vitest";
import { piecesOf } from "../../../../../packages/world/src/town/lines";
import {
  barrels,
  boards,
  boats,
  bridge,
  butterfly,
  type flow,
  fountain,
  made,
  mosaic,
  pies,
  towers,
  wall,
} from "../../logic";
import { chance } from "../../logic/made/seeds";
import { readable, teaches } from "../teaches";
import { words as ofBarrels, shown as showBarrels } from "./barrels-words";
import { words as ofBoards, shown as showBoards } from "./boards-words";
import { words as ofBoats, shown as showBoats } from "./boats-words";
import { words as ofBridge, shown as showBridge } from "./bridge-words";
import { words as ofButterfly, shown as showButterfly } from "./butterfly-words";
import { words as ofFountain, shown as showFountain } from "./fountain-words";
import { words as ofMosaic, shown as showMosaic } from "./mosaic-words";
import { words as ofPies, shown as showPies } from "./pies-words";
import type { AnyFlow, Words } from "./station";
import { words as ofTowers, shown as showTowers } from "./towers-words";
import { words as ofWall, shown as showWall } from "./wall-words";

/** Like a player who walks around and presses, without knowing anything. Always the same way for the same number. */
function dice(seed: number) {
  let n = seed * 7919 + 1;
  return () => {
    n = (n * 16807) % 2147483647;
    return n / 2147483647;
  };
}
interface Lost {
  game: AnyFlow;
  /** One thing that somebody does there without thinking. */
  play(any: (most: number) => number): void;
  words(): Words;
  example(task: AnyFlow["state"]["task"]): readonly Words[];
  levels: number;
  /** One shows it in another way than by choosing, so there is nothing to choose wrong. */
  sure?: true;
}
const all = made.fractions(chance(2));
const at = <T extends { at: string }>(place: string) => all.filter((t) => t.at === place) as unknown as T[];

const stations: Record<string, (kept: flow.Kept, random: () => number) => Lost> = {
  fountain(kept, random) {
    const game = new fountain.Fountain({ tasks: at("fountain"), kept, keep() {}, random });
    let on: number | null = null;
    let out = false;
    return {
      game,
      levels: fountain.LEVELS,
      play(any) {
        on = any(4) ? any(fountain.PARTS) : null;
        out = on === null && any(2) > 0;
        if (on !== null && any(2)) game.turn(on);
      },
      words: () => ofFountain(game.state, on, out),
      example: showFountain,
    };
  },
  barrels(kept, random) {
    const game = new barrels.Barrels({ tasks: at("barrels"), kept, keep() {}, random });
    return {
      game,
      levels: barrels.LEVELS,
      play: (any) => game.choose(any(3)),
      words: () => ofBarrels(game.state),
      example: showBarrels,
    };
  },
  butterfly(kept, random) {
    const game = new butterfly.Butterfly({ tasks: at("butterfly"), kept, keep() {}, random });
    return {
      game,
      levels: butterfly.LEVELS,
      play: (any) => game.touch(any(4) as butterfly.Corner),
      words: () => ofButterfly(game.state, game.wants),
      example: showButterfly,
    };
  },
  bridge(kept, random) {
    const game = new bridge.Bridge({ tasks: at("bridge"), kept, keep() {}, random });
    return {
      game,
      levels: bridge.LEVELS,
      sure: true,
      play: (any) => game.here(any(21) / 20),
      words: () => ofBridge(game.state, game.jumps),
      example: showBridge,
    };
  },
  pies(kept, random) {
    const game = new pies.Pies({ tasks: at("pies"), kept, keep() {}, random });
    return {
      game,
      levels: pies.LEVELS,
      play(any) {
        // Nobody can get stuck: as long as it is open, something can be done at one of the plates.
        const { did, task } = game.state;
        expect(did.some((_, i) => game.can(i)) || task.does === "order").toBe(true);
        if (any(5)) game.put(any(did.length));
        else if (task.does === "order") game.take();
      },
      words: () => ofPies(game.state),
      example: showPies,
    };
  },
  boards(kept, random) {
    const game = new boards.Boards({ tasks: at("boards"), kept, keep() {}, random });
    return {
      game,
      levels: boards.LEVELS,
      play: (any) => game.choose(any(3)),
      words: () => ofBoards(game.state),
      example: showBoards,
    };
  },
  mosaic(kept, random) {
    const game = new mosaic.Mosaic({ tasks: at("mosaic"), kept, keep() {}, random });
    return {
      game,
      levels: mosaic.LEVELS,
      play(any) {
        const { rows, columns } = mosaic.size(game.state.task);
        game.light({ row: any(rows), column: any(columns) });
      },
      words: () => ofMosaic(game.state),
      example: showMosaic,
    };
  },
  boats(kept, random) {
    const game = new boats.Boats({ tasks: at("boats"), kept, keep() {}, random });
    return {
      game,
      levels: boats.LEVELS,
      play: (any) => game.choose(any(3)),
      words: () => ofBoats(game.state),
      example: showBoats,
    };
  },
  towers(kept, random) {
    const game = new towers.Towers({ tasks: at("towers"), kept, keep() {}, random });
    return {
      game,
      levels: towers.LEVELS,
      play: (any) => game.choose(any(3)),
      words: () => ofTowers(game.state),
      example: showTowers,
    };
  },
  wall(kept, random) {
    const game = new wall.Wall({ tasks: at("wall"), kept, keep() {}, random });
    return {
      game,
      levels: wall.LEVELS,
      play: (any) => game.choose(any(3)),
      words: () => ofWall(game.state),
      example: showWall,
    };
  },
};

const nobody: flow.Kept = { at: 0, run: 0, lately: [] };
for (const [name, make] of Object.entries(stations))
  test(`${name}: whatever one did, it says what is asked and what one does next`, () => {
    const seen = new Set<flow.Phase>();
    for (let level = 0; level < make({ ...nobody }, dice(1)).levels; level++)
      for (let seed = 1; seed <= 12; seed++) {
        const random = dice(seed);
        const any = (most: number) => Math.floor(random() * most);
        const lost = make({ at: level, run: 0, lately: [] }, random);
        const { game } = lost;
        for (let i = 0; i < 160; i++) {
          const deed = any(5);
          if (game.open) {
            lost.play(any);
            if (deed === 0) game.send();
          } else if (game.state.phase === "done") {
            if (deed < 2) game.next();
          } else if (lost.sure) (game as bridge.Bridge).walk(any(21) / 20);
          else if (deed < 2) game.explain(any(3));
          if (deed === 3 && !any(3)) game.hint();
          if (any(30) === 0) game.leave();
          const s = game.state;
          seen.add(s.phase);
          const { name: title, text } = lost.words();
          for (const line of [title, text]) expect(line).not.toMatch(/undefined|NaN|null|object/);
          expect(title.length).toBeGreaterThan(3);
          // Hebrew turns the order of a sum around, unless all of it is one piece that is read from the left.
          for (const line of [title, text])
            for (const { text: words } of piecesOf(line).filter((p) => !p.sum))
              expect(words, line).not.toMatch(/[\d?] ?[+−×=<>]|[+−×=<>] ?[\d?]| : /);
          // Nobody says "1 columns".
          for (const line of [title, text]) expect(line).not.toMatch(/(^|[\s-])1 [א-ת]+(ים|ות)(?![א-ת])/);
          // It fits over the world of a narrow phone in two lines at the most.
          expect(title.length, title).toBeLessThan(44);
          expect(text.length, text).toBeLessThan(56);
          // Until one knows the way around, the line also says what one does next.
          if (s.solved < 3) expect(text, `${s.phase}: ${title}`).not.toBe("");
          // After a mistake it always says how one goes on.
          if (s.phase === "off" || s.phase === "unsure") expect(text).not.toBe("");
          // The reason that shows it is never taken away.
          if (s.phase === "why" || s.phase === "unsure") expect(s.tried).not.toContain(s.reasons?.right);
        }
      }
    expect([...seen].sort()).toEqual(
      ["do", "done", "off", "unsure", "why"].filter((p) => p !== "unsure" || !make(nobody, dice(1)).sure),
    );
  });
for (const [name, make] of Object.entries(stations))
  test(`${name}: help shows the way on another one, and never says what comes out`, () => {
    teaches(
      at<{ id: string; level: number; at: string }>(name),
      make,
      name === "fountain" ? [fountain.PARTS] : [],
    );
  });

test("whatever is made can be read: what is asked, and every step of it as an example", () => {
  const station = new Map(Object.entries(stations).map(([at, make]) => [at, make({ ...nobody }, () => 0)]));
  for (const task of all)
    for (const line of station.get(task.at)?.example(task as never) ?? [{ name: task.at, text: "" }])
      readable(line);
});
