import { expect, test } from "vitest";
import pack from "../packs/body-bones.json";
import { BONE_HINTS, Bones, STAYS } from "./bones";
import { boneTask } from "./bones-item";

const tasks = pack.items.map((t) => boneTask.parse(t));
const on = (b: Bones, bone: string | null) => b.stand(bone, 0.1) || b.stand(bone, STAYS);

test("the thigh is asked for first, and then each of the others once", () => {
  const b = new Bones(tasks);
  const seen: string[] = [];
  for (let i = 0; i < tasks.length; i++) {
    seen.push(b.state.task.id);
    expect(on(b, b.state.task.plate[0] ?? "")).toBe(true);
    expect(b.state).toMatchObject({ phase: "found", found: i + 1, told: 0 });
    b.next();
    expect(b.state).toMatchObject({ phase: "found", told: 1 });
    b.next();
  }
  expect(seen[0]).toBe("thigh");
  expect(new Set(seen).size).toBe(tasks.length);
  expect(b.state.phase).toBe("over");
  b.next();
  expect(b.state).toMatchObject({ phase: "ask", found: 0 });
});

test("who only walks over a bone hasn't chosen it, and another bone only says its name", () => {
  const b = new Bones(tasks);
  const right = b.state.task.plate[0] ?? "";
  for (let i = 0; i < 20; i++) {
    expect(b.stand(right, STAYS / 3)).toBe(false);
    expect(b.stand("pelvis", STAYS / 3)).toBe(false);
  }
  expect(b.state.other).toBeNull();
  on(b, "pelvis");
  expect(b.state).toMatchObject({ phase: "ask", other: "pelvis" });
  expect(on(b, null)).toBe(false);
  expect(on(b, right)).toBe(true);
});

test("whoever still stands on the last bone is asked for the next one first", () => {
  const b = new Bones(tasks);
  const last = b.state.task.plate[0] ?? "";
  on(b, last);
  b.next();
  b.next();
  on(b, last);
  expect(b.state).toMatchObject({ phase: "ask", other: null });
  b.stand(null, 0.1);
  on(b, last);
  expect(b.state.other).toBe(last);
});

test("hints end, and who goes away is asked the same again", () => {
  const b = new Bones(tasks);
  for (let i = 0; i < 6; i++) b.hint();
  expect(b.state.hints).toBe(BONE_HINTS);
  const { task } = b.state;
  b.leave();
  expect(b.state).toMatchObject({ task, hints: 0, other: null });
});
