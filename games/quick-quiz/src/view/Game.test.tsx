import type { RoomSession } from "@brainy/game-sdk";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, expect, test, vi } from "vitest";
import game from "../index";
import Game from "./Game";

afterEach(cleanup);
const content = {
  ...(game.packs[0] as (typeof game.packs)[number]),
  items: [
    { ask: "ראשונה", options: ["כן", "לא"], answer: 0 },
    { ask: "שנייה", options: ["כן", "לא"], answer: 0 },
  ],
};

test("a full game reports what was right", () => {
  const done = vi.fn();
  render(<Game content={content} look="city" onLeave={() => {}} onFinish={done} />);
  fireEvent.click(screen.getByRole("button", { name: "כן" }));
  fireEvent.click(screen.getByRole("button", { name: "לא" })); // a second press changes nothing
  expect(screen.getByText("נכון!")).toBeTruthy();
  fireEvent.click(screen.getByRole("button", { name: "לשאלה הבאה" }));
  fireEvent.click(screen.getByRole("button", { name: "לא" }));
  fireEvent.click(screen.getByRole("button", { name: "לתוצאה" }));
  expect(done).toHaveBeenCalledWith(expect.objectContaining({ correct: 1, total: 2 }));
});

test("in a room, players see how far the others are", () => {
  let hear: (id: string, n: number) => void = () => {};
  const room: RoomSession = {
    me: "a",
    players: () => ["a", "b"],
    nameOf: (id) => ({ a: "ינשוף 1", b: "נמר 2" })[id] ?? "",
    send: vi.fn(),
    on: (_event, listener) => {
      hear = listener;
      return () => {};
    },
    onPlayers: () => () => {},
  };
  render(<Game content={content} look="city" room={room} onLeave={() => {}} onFinish={() => {}} />);
  act(() => hear("b", 1));
  expect(screen.getByRole("progressbar", { name: "ההתקדמות של נמר 2" }).getAttribute("aria-valuenow")).toBe(
    "1",
  );
  fireEvent.click(screen.getByRole("button", { name: "כן" }));
  expect(room.send).toHaveBeenCalledWith("answered", 1);
});
