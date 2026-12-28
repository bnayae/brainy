import { fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import { skinById, skins } from "./index";

const places = [
  { gameId: "one", title: "ראשון", summary: "" },
  { gameId: "two", title: "שני", summary: "" },
];

test.each(skins)("skin $id shows every place and enters the right game", async (skin) => {
  const Skin = (await skin.load()).default;
  const enter = vi.fn();
  const view = render(<Skin places={places} onEnter={enter} />);
  expect(screen.getAllByRole("button")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: /שני/ }));
  expect(enter).toHaveBeenCalledWith("two");
  view.unmount();
});

test("an unknown skin falls back to the default one", () => {
  expect(skinById("gone").id).toBe(skins[0].id);
});
