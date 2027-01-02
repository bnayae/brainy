import { act, render } from "@testing-library/react";
import { expect, test } from "vitest";
import game from "../index";
import { type Script, Session, stepOf } from "../logic";
import { Bench } from "./Bench";
import { drawings } from "./reasons";

const [bronze] = (game.packs[0]?.items ?? []) as unknown as [Script];
/** `mine`: one can go down to where copper comes from, and what is asked for there is here at once. */
const begin = (made: number, mine = false) => {
  let ore = false;
  return new Session({
    mine: {
      there: () => mine,
      ore: () => ore,
      took: () => {
        ore = false;
      },
      wants: () => {
        ore = true;
      },
    },
    scripts: game.packs[0]?.items ?? [],
    kept: { made },
    keep: () => {},
    onFinish: () => {},
    onMoment: () => {},
    has: () => true,
    give: () => {},
    random: () => 0.4,
  });
};

test("at every step one thing is said, and only one thing calls, and pressing it leads on", () => {
  for (const [made, mine] of [[0], [1], [2], [7], [1, true], [2, true]] as [number, boolean?][]) {
    const s = begin(made, mine);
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
          return s.state.phase === "origin"
            ? s.melted()
            : s.state.phase === "trial"
              ? s.weighed()
              : s.state.phase === "pour"
                ? s.poured()
                : s.state.phase === "fit"
                  ? s.fitted()
                  : s.cast();
        const call = calls[0] as HTMLElement;
        if (step === "pick") {
          const ask = s.state.order.know?.[s.state.know.at];
          const at = ask?.of.indexOf(ask.right) ?? 0;
          // First a wrong one.
          const button = s.state.know.wrong.length ? at : (at + 1) % (ask?.of.length ?? 1);
          return (call.children[button] as HTMLElement).click();
        }
        if (step === "where") {
          const { of = [], wrong = [] } = s.state.origin ?? {};
          const right = of.findIndex((p) => p === "ground" || p === "afar");
          return (call.children[wrong.length ? right : (right + 1) % of.length] as HTMLElement).click();
        }
        // Up again, and what was brought goes into the fire the next time that one comes.
        if (step === "lift" && seen.filter((x) => x === "lift").length === 1) {
          s.leave();
          return s.come();
        }
        if (step === "guess") return (call.children[1] as HTMLElement).click();
        if (step === "reason") {
          const right = s.state.order.why?.reasons.findIndex((r) => r.right) ?? 0;
          return (call.children[s.state.why.wrong.length ? right : (right + 1) % 3] as HTMLElement).click();
        }
        if (step === "base" || step === "extra" || step === "change") {
          if (call.tagName === "BUTTON") return call.click();
          return (call.querySelector('[data-by="1"]') as HTMLElement).click();
        }
        call.click();
      });
      rerender(<Bench session={s} flat />);
      // Choosing which metal to set changes only what calls.
      if (s.state === before) expect(step).toBe("extra");
      if (s.state.phase === "told" && !s.state.verdict?.right && seen.filter((x) => x === "again").length > 1)
        break;
    }
    expect(seen).toContain("strike");
    if (mine)
      expect(seen).toEqual(expect.arrayContaining(["closer", "stone", "lift", "ore", "watch", "build"]));
    unmount();
  }
});

test("the reasons are circles on the floor: one is told to walk there, and stands in one to choose it", () => {
  const s = begin(1);
  s.come();
  s.add("base", 9);
  s.add("extra", 1);
  s.pour();
  s.poured();
  s.cast();
  s.goOn();
  const went: number[] = [];
  const at = (here: number) => <Bench session={s} flat={false} here={here} onGo={(i) => went.push(i)} />;
  const { container, rerender, getByRole } = render(at(-1));
  const calls = () => [...container.querySelectorAll<HTMLElement>("[data-next]")];
  const said = () => container.querySelector(".bf-do")?.textContent;
  // No card lies over the picture.
  expect(container.querySelector(".bf-reason")).toBeNull();
  expect(said()).toBe("הולכים לעיגול של התשובה הנכונה.");
  act(() => container.querySelectorAll<HTMLElement>(".bf-heard button")[2]?.click());
  expect(went).toEqual([2]);

  const reasons = s.state.order.why?.reasons ?? [];
  const right = reasons.findIndex((r) => r.right);
  const wrong = (right + 1) % 3;
  rerender(at(wrong));
  expect(container.textContent).toContain(reasons[wrong]?.text);
  expect(calls()).toHaveLength(1);
  act(() => getByRole("button", { name: `לבחור: ${reasons[wrong]?.text}` }).click());
  // It says what is wrong with it, and there is nothing to press there any more.
  rerender(at(wrong));
  expect(container.textContent).toContain(reasons[wrong]?.tell);
  expect(said()).toBe("הולכים לעיגול אחר.");
  expect(container.querySelector(".b-action")).toBeNull();
  rerender(at(right));
  act(() => calls()[0]?.click());
  rerender(at(right));
  expect(s.understood).toBe(true);
  expect(calls()).toHaveLength(1);
});

test("the bars are circles on the floor too, and after the right one nothing says any more that it isn't", () => {
  const s = begin(0);
  s.come();
  const at = (here: number) => <Bench session={s} flat={false} here={here} />;
  const { container, rerender, getByRole } = render(at(-1));
  const said = () => container.querySelector(".bf-do")?.textContent;
  for (const ask of s.state.order.know ?? []) {
    rerender(at(-1));
    expect(container.querySelector(".bf-pick")).toBeNull();
    expect(said()).toBe("הולכים לעיגול של המטיל הנכון.");
    const right = ask.of.indexOf(ask.right);
    const wrong = (right + 1) % ask.of.length;
    for (const i of [wrong, right]) {
      rerender(at(i));
      expect(said()).toBe("זה המטיל? לוחצים על הווי.");
      act(() => getByRole("button", { name: /^לבחור: מטיל/ }).click());
      rerender(at(i));
      expect(container.querySelector(".b-action")).toBeNull();
      expect(container.querySelectorAll("[data-next]")).toHaveLength(1);
      expect(s.choice?.found).toBe(i === right ? right : -1);
    }
    expect(container.textContent).toContain(ask.tell);
    expect(container.textContent).not.toContain("לא זה");
    act(() => s.known());
  }
  expect(s.state.phase).toBe("mix");
});

test("every reason has its drawing, or an exercise that is written there", () => {
  for (const o of bronze.orders)
    for (const r of o.why?.reasons ?? [])
      expect([r.draw, r.draw in drawings || /^[\d\s+−×:/]+$/.test(r.draw)]).toEqual([r.draw, true]);
});

test("at the anvil one looks into the plate and comes back to it, and in a test there is nothing to look into", async () => {
  const s = begin(1);
  s.come();
  s.add("base", 9);
  s.add("extra", 1);
  const at = (look: string | null) => (
    <Bench session={s} flat={false} look={look} onLook={(id) => seen.push(id)} />
  );
  const seen: (string | null)[] = [];
  const { container, rerender, findByRole, queryByRole } = render(at(null));
  expect(queryByRole("button", { name: "אטומים" })).toBeNull();
  act(() => s.pour());
  act(() => s.poured());
  rerender(at(null));
  expect(s.state.phase).toBe("strike");
  const point = await findByRole("button", { name: "אטומים" });
  expect(container.querySelectorAll("[data-next]")).toHaveLength(1);
  act(() => point.click());
  for (const p of bronze.inside) {
    rerender(at(p.id));
    expect(container.querySelector("h2")?.textContent).toBe(p.title);
    // One thing calls: the way back to the anvil. The hammer waits.
    expect(container.querySelectorAll("[data-next]")).toHaveLength(1);
    act(() => (container.querySelector("[data-next]") as HTMLElement).click());
  }
  expect(seen).toEqual(["tin", null, null]);
  expect(s.state.phase).toBe("strike");
});

test("every plate says that it is bronze, and nothing that is said before the answer gives the numbers away", () => {
  for (const o of bronze.orders) {
    if (o.use === "build") expect([o.id, o.name.includes("ברונזה")]).toEqual([o.id, true]);
    expect([o.id, /ברונזה|ענק/.test(o.say)]).toEqual([o.id, true]);
  }
  // Before the question why, the point of the atoms only asks.
  for (const p of bronze.inside) expect(p.say).not.toMatch(/\d/);
});

test("one looks at the stone and at the jug from close by, and is back at the question", () => {
  const s = begin(1, true);
  s.come();
  const { container, rerender, getByRole, getByText } = render(<Bench session={s} flat />);
  const title = () => container.querySelector(".bf-ask h2")?.textContent;
  const asked = title();
  act(() => s.peek("jug"));
  rerender(<Bench session={s} flat />);
  expect(title()).toBe("כד ישן מנחושת");
  act(() => getByRole("button", { name: "חזרה לשאלה" }).click());
  rerender(<Bench session={s} flat />);
  expect(title()).toBe(asked);
  act(() => s.choice?.pick(s.state.origin?.of.indexOf("ground") ?? -1));
  act(() => s.on());
  rerender(<Bench session={s} flat />);
  expect(getByText("האבן היא מלכיט")).toBeTruthy();
  expect(container.querySelector(".bf-formula")?.textContent).toBe("Cu2CO3(OH)2");
});
