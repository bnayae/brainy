import { expect, test } from "vitest";
import { plumage } from "../../birds/plumage";
import { lands } from "./lands";
import { mostOf, picturesOf, plainOf } from "./landscape";

test("no picture beside the globe is larger on the graphics chip than it is seen, and a small bird wears small feathers", () => {
  for (const { id, landscape } of lands) {
    if (!landscape) continue;
    for (const up of [true, false])
      for (const url of picturesOf(landscape, up)) {
        const most = mostOf(landscape, up, url, 1.6);
        const b = landscape.boards[up ? "up" : "wide"].find((b) => b.picture === url);
        if (url === plumage) expect(most, id).toBe(512);
        else if (!b || b.fills) expect(most, id).toBe(2048);
        // As sharp as a phone can show it, and sharper on a larger screen.
        else {
          const [from, to] = b.part ?? [0, 1];
          expect(most * (to - from), id).toBeGreaterThanOrEqual(Math.min(2048 * (to - from), b.size[0] * 3));
          expect(mostOf(landscape, up, url, 5)).toBeGreaterThanOrEqual(most);
        }
        // Smaller copies of the far painting are only for a small screen.
        expect(plainOf(landscape, up, url, 1.6), id).toBe(!!b?.fills);
        expect(plainOf(landscape, up, url, 0.9), id).toBe(false);
      }
  }
});
