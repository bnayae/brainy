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

/**
 * Brings a part, and tells how far it is. In a browser everything is a request away. `wanted`: nobody needs it yet, so one
 * only looks whether it came another time.
 */
export function usePart(part: Part, wanted = true): Far {
  const [far, setFar] = useState<Far>(() => ({ here: allHere() || undefined, share: 0 }));
  useEffect(() => {
    if (allHere()) return;
    let gone = false;
    let trying = false;
    const get = async () => {
      if (trying) return;
      trying = true;
      try {
        if (!(await isHere(part))) {
          if (!gone) setFar({ here: false, share: 0 });
          if (!wanted) return;
          await bring(part, (share) => !gone && setFar({ here: false, share }));
        }
        if (!gone) setFar({ here: true, share: 1 });
        removeEventListener("online", get);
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
  }, [part, wanted]);
  return far;
}
