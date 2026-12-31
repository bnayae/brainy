import { skinById, type WorldSkin } from "@brainy/world";
import { allHere, bring, isHere } from "@brainy/world/later";
import { useCallback, useEffect, useRef, useState } from "react";

/** A look that was chosen and isn't on this device yet. */
export interface Coming {
  id: string;
  share: number;
  /** There is no net now. Choosing it again tries again. */
  failed?: boolean;
}
const KEY = "brainy.skin";

/**
 * How the world looks. In the Android app a look may have to come first: until it is here, the game goes on as it
 * looks now. Undefined for a moment at the start, while the device says whether the chosen look is here.
 */
export function useSkin(): [WorldSkin | undefined, (id: string) => void, Coming | undefined] {
  const saved = localStorage.getItem(KEY);
  const [skin, setSkin] = useState(() => {
    const it = skinById(saved);
    return !it.part || allHere() ? it : undefined;
  });
  const [coming, setComing] = useState<Coming>();
  const wish = useRef(saved);

  const choose = useCallback(async (id: string) => {
    wish.current = id;
    localStorage.setItem(KEY, id);
    const it = skinById(id);
    const wanted = () => wish.current === id;
    if (!it.part || (await isHere(it.part))) {
      if (!wanted()) return;
      setComing(undefined);
      setSkin(it);
      return;
    }
    if (!wanted()) return;
    setSkin((now) => now ?? skinById(null));
    setComing({ id, share: 0 });
    try {
      await bring(it.part, (share) => wanted() && setComing({ id, share }));
      if (!wanted()) return;
      setComing(undefined);
      setSkin(it);
    } catch {
      if (wanted()) setComing({ id, share: 0, failed: true });
    }
  }, []);
  // The look of the last time.
  useEffect(() => {
    if (!skin && saved) void choose(saved);
  }, [skin, saved, choose]);
  return [skin, choose, coming];
}
