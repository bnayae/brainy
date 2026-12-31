import type { Keep } from "@brainy/game-sdk";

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
