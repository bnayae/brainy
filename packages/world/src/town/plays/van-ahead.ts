import { bring, isHere } from "../../later";
import { bringCuts } from "./cutouts";
import { bringStall } from "./stall";
import { vans } from "./van";

/** So long a street waits for its vans, in milliseconds. After that it opens without them, and they are there the next time. */
const WAITS = 8000;

/** Whether their part is on this device. In the Android app it isn't in the install (apps/web/later.json). */
export async function vansHere(): Promise<boolean> {
  if (await isHere("vans")) return true;
  return new Promise((done) => {
    const late = setTimeout(done, WAITS, false);
    bring("vans")
      .then(
        () => done(true),
        () => done(false),
      )
      .finally(() => clearTimeout(late));
  });
}
/**
 * The three vans and what lives in them, before somebody builds them: a street that is ready has them from its first
 * picture. False: they can't come now, and the street opens without them.
 */
export const fruitAhead = async (): Promise<boolean> =>
  (await vansHere()) &&
  Promise.all([bringCuts(), ...(["apples", "berries", "fruit"] as const).map(bringStall), vans.bring()]).then(
    () => true,
    () => false,
  );
