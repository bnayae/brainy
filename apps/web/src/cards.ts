import type { CardSet, Cards } from "@brainy/game-sdk";
import { lazy, useMemo, useState } from "react";
import { keeper } from "./keep";

/** Every subject that has cards, and who brings them. Loaded only when the collection is opened. */
export const sets: Record<string, () => Promise<{ default: CardSet }>> = {
  greece: () => import("@brainy/bronze-forge/cards"),
};
const store = keeper("cards");
const read = () => {
  const all = store.read();
  return Array.isArray(all) ? all.filter((c): c is string => typeof c === "string") : [];
};
// The night sky waits until an owner has seen it, so only the build of the checks has it.
const Page = import.meta.env.VITE_WAITING_GAMES ? lazy(() => import("./Collection")) : undefined;

/** The one collection of the whole app, on this device. A card that is in it stays. */
export function useCards(): Cards {
  const [held, setHeld] = useState(read);
  return useMemo(
    () => ({
      held,
      Page,
      give(id) {
        // What another window added is kept too.
        const all = [...new Set([...read(), id])];
        store.write(all);
        setHeld(all);
      },
    }),
    [held],
  );
}
