import { describe, expect, it, vi } from "vitest";
import { Shared } from "./shared";

// Three vans and three monkeys have one shape each: it is brought once, and let go of with the last of them.

const soon = () => new Promise((r) => setTimeout(r));
describe("what several stands share", () => {
  it("is brought once, and let go of when nobody has it any more", async () => {
    const make = vi.fn(async () => ({}));
    const drop = vi.fn();
    const it = new Shared(make, drop);
    const [a, b] = [vi.fn(), vi.fn()];
    const gives = [it.use(a), it.use(b)];
    await soon();
    expect(a).toHaveBeenCalledOnce();
    expect(b).toHaveBeenCalledOnce();
    expect(make).toHaveBeenCalledOnce();
    gives[0]?.();
    gives[0]?.();
    expect(drop).not.toHaveBeenCalled();
    gives[1]?.();
    expect(drop).toHaveBeenCalledOnce();
  });
  it("is there at once for whoever asks after it came", async () => {
    const it = new Shared(
      async () => 7,
      () => {},
    );
    await it.bring();
    const then = vi.fn();
    it.use(then);
    expect(then).toHaveBeenCalledWith(7);
  });
  it("is asked for again when it didn't come, and nobody who left gets it", async () => {
    let fails = true;
    const it = new Shared(
      async () => {
        if (fails) throw new Error("no net");
        return 1;
      },
      () => {},
    );
    const [early, late] = [vi.fn(), vi.fn()];
    it.use(early);
    await soon();
    fails = false;
    it.use(late)();
    it.use(early);
    await soon();
    expect(early).toHaveBeenCalledOnce();
    expect(late).not.toHaveBeenCalled();
  });
});
