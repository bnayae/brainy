import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, beforeEach, expect, test, vi } from "vitest";

const canvas = () => document.createElement("canvas");
vi.mock("./picture", () => ({
  ofWorld: async () => canvas(),
  ofMountain: async () => canvas(),
  ofSummary: async () => canvas(),
}));
vi.mock("../path/mountain", () => ({ picturesFor: async () => ({}) }));
vi.mock("./before", () => ({ worldBefore: async () => canvas() }));
const send = vi.hoisted(() => vi.fn(async () => "yes"));
const save = vi.hoisted(() => vi.fn(async () => "yes"));
vi.mock("./send", () => ({ canSend: () => true, send, save }));

import Share from "./Share";

function Page() {
  const [inside, set] = useState<string | undefined>("now");
  const back = () => set((v) => (v?.includes("/") ? v.slice(0, v.lastIndexOf("/")) : undefined));
  const no = () => {};
  return inside ? <Share inside={inside} onInside={set} onBack={back} onMenu={no} onClose={no} /> : null;
}
const button = (name: string) => screen.getByRole("button", { name });
const press = async (name: string) => act(async () => void fireEvent.click(button(name)));
const write = (n: string) => fireEvent.change(screen.getByRole("textbox"), { target: { value: n } });

beforeEach(() => {
  localStorage.clear();
  vi.spyOn(Math, "random").mockReturnValue(0);
});
afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

test("nothing is sent before a grown-up said yes, and after it only by a press", async () => {
  await act(async () => void render(<Page />));
  await press("לשלוח");
  expect(send).not.toHaveBeenCalled();
  expect(screen.getByText("אלף מאה ואחת עשרה")).toBeTruthy();
  write("2222");
  await press("לאשר שיתוף");
  expect(screen.getByRole("status").textContent).toContain("מספר אחר");
  write("1111");
  await press("לאשר שיתוף");
  // The yes opens the way and sends nothing by itself.
  expect(send).not.toHaveBeenCalled();
  await press("לשלוח");
  expect(send).toHaveBeenCalledOnce();
});
test("the yes holds the next time, and can be taken back", async () => {
  localStorage.setItem("brainy.keep.share", JSON.stringify("yes"));
  await act(async () => void render(<Page />));
  await press("לשלוח");
  expect(send).toHaveBeenCalledOnce();
  await press("לכבות את השיתוף במכשיר הזה");
  await press("לשלוח");
  expect(send).toHaveBeenCalledOnce();
  expect(button("לאשר שיתוף")).toBeTruthy();
});
test("a picture can always be saved, with no grown-up", async () => {
  await act(async () => void render(<Page />));
  await press("לשמור תמונה");
  expect(save).toHaveBeenCalledOnce();
  expect(screen.getByRole("status").textContent).toContain("נשמרה");
});
