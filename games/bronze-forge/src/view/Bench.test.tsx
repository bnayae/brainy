import { act, render } from "@testing-library/react";
import { expect, test } from "vitest";
import game from "../index";
import { Session, stepOf } from "../logic";
import { Bench } from "./Bench";

const begin = (made: number) =>
  new Session({
    orders: game.packs[0]?.items ?? [],
    kept: { made },
    keep: () => {},
    onFinish: () => {},
    onMoment: () => {},
    has: () => true,
    give: () => {},
    random: () => 0.4,
  });

test("at every step one thing is said, and only one thing calls, and pressing it leads on", () => {
  for (const made of [0, 1, 2, 7]) {
    const s = begin(made);
    s.come();
    const { container, rerender, unmount } = render(<Bench session={s} flat />);
    const seen: string[] = [];
    for (let i = 0; i < 60 && !(s.state.phase === "done" && s.state.made > made); i++) {
      const step = stepOf(s);
      seen.push(step);
      const calls = container.querySelectorAll("[data-next]");
      if (step === "watch") expect([step, calls.length]).toEqual([step, 0]);
      else {
        expect([step, calls.length]).toEqual([step, 1]);
        expect(container.querySelectorAll(".bf-do")).toHaveLength(1);
      }
      const before = s.state;
      act(() => {
        if (step === "watch")
          return s.state.phase === "pour" ? s.poured() : s.state.phase === "fit" ? s.fitted() : s.cast();
        const call = calls[0] as HTMLElement;
        if (step === "pick") {
          const ask = s.state.order.know?.[s.state.know.at];
          const at = ask?.of.indexOf(ask.right) ?? 0;
          // First a wrong one.
          const button = s.state.know.wrong.length ? at : (at + 1) % (ask?.of.length ?? 1);
          return (call.children[button] as HTMLElement).click();
        }
        if (step === "reason") {
          const right = s.state.order.why?.reasons.findIndex((r) => r.right) ?? 0;
          return (call.children[s.state.why.wrong.length ? right : (right + 1) % 3] as HTMLElement).click();
        }
        if (step === "copper" || step === "tin" || step === "change") {
          if (call.tagName === "BUTTON") return call.click();
          return (call.querySelector('[data-by="1"]') as HTMLElement).click();
        }
        call.click();
      });
      rerender(<Bench session={s} flat />);
      // Choosing which metal to set changes only what calls.
      if (s.state === before) expect(step).toBe("tin");
      if (s.state.phase === "told" && !s.state.verdict?.right && seen.filter((x) => x === "again").length > 1)
        break;
    }
    expect(seen).toContain("strike");
    unmount();
  }
});
