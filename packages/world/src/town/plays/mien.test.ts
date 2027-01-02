import { expect, it } from "vitest";
import { type Face, Mien } from "./mien";

// The face of the monkey goes from one painting to the other, and never jumps.

const STEP = 1 / 30;
const watched = (faces: readonly Face[], jaw = (f: Face) => (f === "open" ? 1 : 0)) => {
  const mien = new Mien();
  const seen: ReturnType<typeof look>[] = [];
  const look = () => ({ ...mien.head, fades: mien.was?.seen ?? 0 });
  for (const face of faces)
    for (let i = 0; i < 30; i++) {
      mien.step(STEP, face, false, jaw(face), false);
      seen.push(look());
    }
  return seen;
};
it("changes its painting only while its eyes are shut and its mouth is closed", () => {
  const seen = watched(["smile", "open", "thinks", "happy", "smile", "open", "happy"]);
  let changes = 0;
  seen.forEach((now, i) => {
    const was = seen[i - 1];
    if (!was) return;
    expect(Math.abs(now.lids - was.lids)).toBeLessThan(0.5);
    expect(Math.abs(now.mouth - was.mouth)).toBeLessThan(0.5);
    if (now.wakes === was.wakes) return;
    changes++;
    expect([now.lids, now.chin ? now.mouth : 0]).toEqual([0, 0]);
    // The one before is still seen for a moment.
    if (now.shut !== was.shut) expect(now.fades).toBeGreaterThan(0);
  });
  expect(changes).toBeGreaterThan(4);
});
it("gets there, and looks again while it is glad", () => {
  const last = (f: Face) => watched([f]).at(-1);
  expect(last("open")).toMatchObject({ wakes: "open", lids: 1, mouth: 1 });
  expect(last("thinks")).toMatchObject({ wakes: "thinks", lids: 1 });
  const glad = watched(["happy", "happy", "happy"]).map((h) => h.lids);
  expect(glad.slice(8)).toContain(0);
  expect(glad.slice(8)).toContain(1);
});
it("is there at once for whoever asked for less motion", () => {
  const mien = new Mien();
  mien.step(0, "open", false, 1, true);
  expect(mien.head).toMatchObject({ wakes: "open", lids: 1, mouth: 1 });
  expect(mien.was).toBeNull();
});
