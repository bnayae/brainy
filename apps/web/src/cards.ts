import type { CardSet, Cards } from "@brainy/game-sdk";
import { lazy, useMemo, useState } from "react";
import { keeper } from "./keep";

/** Every subject that has cards, and who brings them. Loaded only when the collection is opened. */
export const sets: Record<string, () => Promise<{ default: CardSet }>> = {
  greece: () => import("@brainy/bronze-forge/cards"),
  sea: () => import("./mine/strait"),
  thanks: () => import("./mine/thanks"),
};
/** The card that comes when a whole game went well, for a game that has one. */
export const forAllOf: Record<string, string> = { "monster-sea": "sea/strait" };
const store = keeper("cards");
/** What is held now, on this device. */
export const heldCards = () => {
  const all = store.read();
  return Array.isArray(all) ? all.filter((c): c is string => typeof c === "string") : [];
};
const Page = lazy(() => import("./Collection"));

/** The one collection of the whole app, on this device. A card that is in it stays. */
export function useCards(): Cards {
  const [held, setHeld] = useState(heldCards);
  return useMemo(
    () => ({
      held,
      Page,
      give(id) {
        // What another window added is kept too.
        const all = [...new Set([...heldCards(), id])];
        store.write(all);
        setHeld(all);
      },
    }),
    [held],
  );
}
