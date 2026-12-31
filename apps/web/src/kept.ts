/**
 * What waits in the middle of each game, on this device only. A game decides what it keeps and checks what it gets back,
 * for it may be from an older version.
 */
const key = (game: string) => `brainy.kept.${game}`;

export function kept(game: string): unknown {
  try {
    return JSON.parse(localStorage.getItem(key(game)) ?? "null") ?? undefined;
  } catch {
    return undefined;
  }
}
/** Null: nothing waits there any more. */
export function keep(game: string, value: unknown) {
  try {
    if (value === null || value === undefined) localStorage.removeItem(key(game));
    else localStorage.setItem(key(game), JSON.stringify(value));
  } catch {
    // Private browsing: it waits until the app is closed.
  }
}
export const waiting = (game: string) => kept(game) !== undefined;
