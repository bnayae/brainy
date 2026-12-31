import type { BagPage, Finds } from "@brainy/game-sdk";
import { FoundThing } from "@brainy/ui/found";
import { lazy, Suspense } from "react";
import { keeper } from "../keep";
import { after, type Bag, readBag, swap, take } from "./store";
import { type Area, areas, efforts, FIRST, things } from "./things";

const store = keeper("bag");
export const read = () => readBag(store.read(), things, areas);

const bring = () => import("./Page");
const Inside = lazy(bring);
/** The area where one plays now, and which places are in the app. */
let now: { area: Area; there(place: string): boolean } | undefined;
const Page = (props: BagPage) => <Suspense>{now && <Inside {...props} {...now} />}</Suspense>;

/**
 * The bag, for the game of one area, and undefined where nothing is found. Brought only together with a game, so the first
 * screen stays as small as it was. `show` gets it again after every change.
 */
export function openBag(game: string, there: (place: string) => boolean, show: (finds: Finds) => void) {
  const area = areas[game];
  if (!area) return undefined;
  now = { area, there };
  const change = (to: (bag: Bag) => Bag) => {
    // Read again each time: another window may have changed it.
    const old = read();
    const next = to(old);
    if (next !== old) {
      store.write(next);
      tell(next);
    }
    return next !== old;
  };
  const tell = (bag: Bag) => {
    const { waits, finds = 0 } = bag.areas[game] ?? {};
    const held = Object.fromEntries(area.all.map((id) => [id, bag.held[id] ?? 0]));
    const thing = waits && things[waits.thing];
    if (thing || Object.values(held).some(Boolean)) void bring().catch(() => {});
    show({
      held,
      found:
        waits && thing
          ? {
              id: waits.thing,
              say: `מצאת ${thing.one}`,
              did: efforts[waits.effort] as string,
              ...(finds === 1 && { first: FIRST }),
              picture: thing.picture,
            }
          : null,
      take: () => void change((b) => take(b, game)),
      swap: (id) => {
        const to = things[id]?.becomes;
        return !!to && change((b) => swap(b, id, to));
      },
      Page,
      Thing: FoundThing,
    });
  };
  tell(read());
  return { effort: (name: string) => void change((b) => after(b, game, area, name)) };
}
