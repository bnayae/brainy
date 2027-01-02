import { quiet } from "@brainy/world/ahead";
import { allHere, bring, isHere, type Part } from "@brainy/world/later";
import { useEffect, useState } from "react";

/** How far a part of the game is that isn't in the install of the Android app. */
export interface Far {
  /** Undefined for a moment at the start, while the device is asked. */
  here: boolean | undefined;
  /** From 0 to 1. */
  share: number;
  /** It can't come now. Once there is a net it is asked for again. */
  failed?: boolean;
}

/** Two parts that are of use only together. */
export const together = (a: Far, b: Far): Far => ({
  here: a.here === undefined || b.here === undefined ? undefined : a.here && b.here,
  share: ((a.here ? 1 : a.share) + (b.here ? 1 : b.share)) / 2,
  ...(a.failed || b.failed ? { failed: true } : {}),
});

/**
 * Brings a part, and tells how far it is. In a browser everything is a request away. Everybody gets it at once, or only
 * who comes near it, while `near` says so: then it is fetched quietly, after the place one is in was built. What began to
 * come goes on when one walks away, and what didn't come is asked for again with a net, or when one comes near again.
 */
export function usePart(part: Part, near?: boolean): Far {
  const [far, setFar] = useState<Far>(() => ({ here: allHere() || undefined, share: 0 }));
  // Which one it is, is known from the start, so that nobody waits for what was here all along.
  useEffect(() => {
    if (allHere()) return;
    let gone = false;
    void isHere(part).then((here) => !gone && setFar((now) => (now.here ? now : { ...now, here })));
    return () => {
      gone = true;
    };
  }, [part]);
  const wanted = near !== false && far.here === false;
  useEffect(() => {
    if (!wanted) return;
    let gone = false;
    let trying = false;
    const get = async () => {
      if (trying) return;
      trying = true;
      setFar({ here: false, share: 0 });
      try {
        if (near) await quiet(() => !gone);
        if (gone) return;
        await bring(part, (share) => !gone && setFar({ here: false, share }));
        // Also for whoever has walked away meanwhile.
        setFar({ here: true, share: 1 });
      } catch {
        if (!gone) setFar({ here: false, share: 0, failed: true });
      } finally {
        trying = false;
      }
    };
    addEventListener("online", get);
    void get();
    return () => {
      gone = true;
      removeEventListener("online", get);
    };
  }, [part, near, wanted]);
  return far;
}
