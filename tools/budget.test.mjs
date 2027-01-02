// @vitest-environment node
import { expect, test } from "vitest";
import { firstOf, partsOf, stands, tooHeavy, weighs } from "./budget.mjs";

const most = { character: 450, helper: 200, face: 8, clip: 400, area: 4000, picture: 1500 };
const file = (path, kb) => ({ path, bytes: kb * 1000 });

test("one look of an area is counted at a time, with what both of them share", () => {
  const parts = partsOf([
    file("stage/stage.bin", 700),
    file("stage/city-near.webp", 1400),
    file("stage/sketch-near.webp", 900),
    file("town/square/place.bin", 1600),
  ]);
  expect(parts).toContainEqual(["area", "stage, city", 2100]);
  expect(parts).toContainEqual(["area", "stage, sketch", 1600]);
  expect(parts).toContainEqual(["area", "town/square, city", 1600]);
  expect(tooHeavy(parts, most)).toEqual([]);
});

test("a shelf of words that comes by itself is an area of its own", () => {
  const parts = partsOf([
    file("words/home.bin", 160),
    file("words/voice-en-home.mp3", 170),
    file("words/food.bin", 200),
    file("words/news-eat.avif", 120),
    file("words/voice-en-news-more.mp3", 110),
  ]);
  expect(parts).toContainEqual(["area", "news, city", 230]);
  expect(parts).toContainEqual(["area", "shelf_home, city", 330]);
  expect(parts).toContainEqual(["area", "words, city", 200]);
});

test("what is too heavy is named, and the drawn street may stay as it was", () => {
  const heavy = (...files) => tooHeavy(partsOf(files), most);
  expect(heavy(file("characters/wizard.glb", 451))).toEqual([
    "character wizard.glb: 451 KB, and 450 KB is the most",
  ]);
  expect(heavy(file("music/long.m4a", 900), file("music/long.json", 900))).toHaveLength(1);
  expect(heavy(file("space/place.bin", 4100))).toHaveLength(2);
  expect(heavy(file("street.bin", 5390))).toEqual([]);
  expect(heavy(file("street.bin", 5500))).toEqual([
    "area the drawn street: 5500 KB, and 5400 KB is the most",
  ]);
  expect(stands(partsOf([file("street.bin", 4246)]), "area", most)).toBe(
    "area: 4246 of 5400 KB (the drawn street)",
  );
  expect(stands([], "area", most)).toBeUndefined();
});

test("a part with a number of its own isn't counted with everything else", () => {
  const files = [file("assets/far.avif", 300), file("assets/near.avif", 200), file("index.html", 7)];
  const parts = { countries: ["assets/far.avif"], music: ["assets/near.avif"] };
  expect(weighs(files, parts, { countries: 10000 })).toEqual({
    all: 207,
    parts: [["part", "countries", 300]],
  });
});

test("the opening is what the page brings by itself, with what its code can't begin without", () => {
  const page = `<script type="module" crossorigin src="./assets/index-a.js"></script>
    <link rel="modulepreload" crossorigin href="./assets/runtime-b.js">
    <link rel="stylesheet" crossorigin href="./assets/index-c.css">`;
  expect(firstOf(page)).toEqual(["assets/index-a.js", "assets/runtime-b.js"]);
});
