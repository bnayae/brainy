import { inside, placeById, places, secrets, views } from "@brainy/world/town/places";
import { expect, test } from "vitest";
import { partOf } from "./later";

const file = (name: string) => `../../packages/world/assets/${name}`;

test("what isn't needed at first is in a part, and everything else is in the install", () => {
  expect(partOf([file("music/slow-burn-1.m4a")])).toBe("music");
  expect(partOf([file("music/take-the-lead-1.m4a")])).toBeUndefined();
  // What lies in the square of the geometry is in the install, and what the mosaic itself is made of isn't.
  expect(partOf([file("mosaic/lying.webp")])).toBeUndefined();
  expect(partOf([file("mosaic/fox.bin")])).toBe("places");
  expect(partOf([file("mosaic/sketch-stones.webp")])).toBe("sketch");
  expect(partOf([file("street.bin")])).toBe("sketch");
  // A country rises with its own colours before its landscape is on the phone.
  expect(partOf([file("town/globe-peru/far.avif")])).toBe("countries");
  expect(partOf([file("town/globe-peru/face.webp")])).toBe("places");
  expect(partOf([file("town/globe/map.avif")])).toBe("places");
  expect(partOf([file("town/countries/gate.avif")])).toBe("places");
  // The street of the words comes by itself, and its sign, its map and what one sees through its gate don't wait for it.
  expect(partOf([file("town/languages/gate.avif")])).toBe("languages");
  expect(partOf([file("words/food.bin")])).toBe("languages");
  expect(partOf([file("words/news-eat.avif")])).toBe("news");
  expect(partOf([file("words/voice-en-news-more.mp3")])).toBe("news");
  expect(partOf([file("ways/to/languages.webp")])).toBe("places");
  expect(partOf([file("town/maps/languages.webp")])).toBe("places");
  expect(partOf([file("town/views/languages.webp")])).toBeUndefined();
  // The mouths come with their hall, and what one sees through their gate is in the install.
  expect(partOf([file("mouth/light.bin")])).toBe("mouths");
  expect(partOf([file("mirrors/words/slow-three.mp3")])).toBe("mouths");
  expect(partOf([file("town/views/mirrors.webp")])).toBeUndefined();
  // The vans with the fruit come by themselves, and the street they stand in doesn't wait for them.
  expect(partOf([file("town/times/stall-apples.avif")])).toBe("vans");
  expect(partOf([file("town/times/stall.bin")])).toBe("vans");
  expect(partOf([file("town/times/things-painted.avif")])).toBe("vans");
  expect(partOf([file("town/times/van.avif")])).toBe("vans");
  expect(partOf([file("town/times/things.avif")])).toBe("places");
  // The race by ear has its voices and its things in a part of its own. What one sees through its gate comes with the street.
  expect(partOf([file("race/voices.mp3")])).toBe("race");
  expect(partOf([file("race/things.bin")])).toBe("race");
  expect(partOf([file("town/views/race.avif")])).toBe("languages");
  // Who lives in the sea comes with it, and so does the boat, also the one that waits in the square.
  expect(partOf([file("town/sea/beast.avif")])).toBe("sea");
  // The recordings come once somebody stands by what they are about. What they say is written, and stays.
  expect(partOf([file("explain/rust.mp3")])).toBe("talks");
  expect(partOf([file("explain/rust.json")])).toBeUndefined();
  expect(partOf([file("town/sea/boat.bin")])).toBe("sea");
  // Through a closed gate one sees only light, so what one sees behind it comes with the sea too.
  expect(partOf([file("ways/to/sea.avif")])).toBe("sea");
  expect(partOf([file("sketch-near.webp")])).toBe("sketch");
  expect(partOf([file("stage/sketch-near.webp")])).toBe("sketch");
  expect(partOf([file("stage/city-near.webp")])).toBeUndefined();
  // The hall of skeletons and the journey in the blood come together, and what one sees of them from elsewhere doesn't.
  expect(partOf([file("town/body/things.bin")])).toBe("body");
  expect(partOf([file("town/vessel/wall.avif")])).toBe("body");
  expect(partOf([file("town/maps/body.webp")])).toBe("places");
  expect(partOf([file("town/views/body.webp")])).toBeUndefined();
  // What is in another language comes only to who plays in it, but for what one sees at first.
  expect(partOf([file("town/times/boards.en.avif")])).toBe("english");
  expect(partOf([file("town/body/boards.en.avif")])).toBe("english");
  expect(partOf([file("town/maps/times.en.webp")])).toBe("english");
  expect(partOf([file("town/square/signs.en.avif")])).toBeUndefined();
  expect(partOf([file("town/views/times.en.webp")])).toBeUndefined();
  expect(partOf([file("characters/runner.glb")])).toBeUndefined();
  expect(partOf(["src/index.css"])).toBeUndefined();
  expect(partOf([])).toBeUndefined();
});

test("a file with two names is in the install when one of them is", () => {
  expect(partOf([file("sketch-gate.avif"), file("city-gate.avif")])).toBeUndefined();
});

test("every place says which part brings it, and what one sees through a gate is there when the gate is", () => {
  const name = (url: string) => `${decodeURIComponent(new URL(url, "file:///").pathname)}`;
  for (const { id, part, file, pictures } of [...places, ...secrets]) {
    expect(partOf([name(file)]), id).toBe(part);
    // A painting that the install holds may be used by a place that comes later, and not the other way round.
    if (!part) for (const p of Object.values(pictures)) expect(partOf([name(p)]), p).toBeUndefined();
    // What everybody gets is there before any other part is asked for, and a part never counts on another one.
    for (const p of Object.values(pictures))
      expect([undefined, "places", part], p).toContain(partOf([name(p)]));
  }
  // In the install, or in the part that brings the street in which its gate stands.
  for (const [to, view] of Object.entries(views))
    expect([undefined, placeById(inside[to] ?? "")?.part], view).toContain(partOf([name(view)]));
  expect(places[0].part).toBeUndefined();
});
