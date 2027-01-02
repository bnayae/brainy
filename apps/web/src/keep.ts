import type { Carries, Keep } from "@brainy/game-sdk";

/** What a game remembers, only on this device. A device that keeps nothing plays all the same. */
export const keeper = (game: string): Keep => {
  const key = `brainy.keep.${game}`;
  return {
    read() {
      try {
        return JSON.parse(localStorage.getItem(key) ?? "null") ?? undefined;
      } catch {
        return undefined;
      }
    },
    write(value) {
      try {
        localStorage.setItem(key, JSON.stringify(value));
      } catch {
        // There is no room, or it isn't allowed. The game goes on, and only starts over the next time.
      }
    },
  };
};

/** What is carried between the games: asked for, or already on the way. */
export function carrier(): Carries {
  const bag = keeper("carried");
  const all = () => {
    const now = bag.read();
    return (typeof now === "object" && now ? now : {}) as Record<string, "asked" | "here">;
  };
  const put = (what: string, as: "asked" | "here") => bag.write({ ...all(), [what]: as });
  return {
    asks: (what) => all()[what] !== "here" && put(what, "asked"),
    asked: (what) => all()[what] === "asked",
    gives: (what) => put(what, "here"),
    has: (what) => all()[what] === "here",
    took(what) {
      const { [what]: _, ...rest } = all();
      bag.write(rest);
    },
  };
}
