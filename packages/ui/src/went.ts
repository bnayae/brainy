import type { SoFar, Went } from "@brainy/game-sdk";
import { createContext, useContext, useEffect, useRef } from "react";

/**
 * Where it is said how it goes. Only the app listens, if anybody does. `aside`: something that isn't the game lies over
 * it now, such as the menu. `near`: one stands where something can be done.
 */
export type Says = (what: Went | "aside" | "back" | "near", at?: string) => void;
export const SaysContext = createContext<Says | undefined>(undefined);

/** Says each thing once, when it happens: a number that grew, or a round that is over. */
export function useSoFar(so: SoFar | undefined) {
  const says = useContext(SaysContext);
  const was = useRef<SoFar>(undefined);
  const { wrong, right, over, at } = so ?? {};
  useEffect(() => {
    if (wrong === undefined || right === undefined) return;
    const old = was.current;
    was.current = { wrong, right, over, at };
    if (old && right > old.right) says?.("right", at);
    if (old && wrong > old.wrong) says?.("wrong", at);
    if (over && !old?.over) says?.("over", at);
  }, [says, wrong, right, over, at]);
  return says;
}
/** Whatever uses this lies over the game for as long as it is there. */
export function useAside() {
  const says = useContext(SaysContext);
  useEffect(() => {
    says?.("aside");
    return () => says?.("back");
  }, [says]);
}
