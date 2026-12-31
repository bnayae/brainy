import { expect, test } from "vitest";
import { checkCredits, libraries } from "./credits.mjs";

const song = { name: "A song", files: ["packages/world/assets/music/a-song-"] };
const androidx = { name: "AndroidX", android: ["androidx."] };
const files = ["packages/world/assets/music/a-song-1.mp3", "packages/world/assets/street.bin"];
const ours = ["packages/world/assets/street.bin"];
const check = (more = [], credits = [song, androidx], own = ours, gradle = "") =>
  checkCredits([...files, ...more], credits, own, gradle).join("\n");

test("what has a credit, or is all our own, passes", () => {
  expect(check()).toBe("");
  expect(check(["packages/world/model/land.txt", "packages/world/model/pictures/a.webp"])).toBe("");
  expect(check(["design/a.webp", "games/x/src/view/Game.tsx"])).toBe("");
});

test.each([
  "packages/world/assets/music/other-1.mp3",
  "packages/world/assets/voices/readme.txt",
  "games/x/src/view/bird.webp",
  "apps/web/public/globe.json",
  "packages/ui/src/letters.woff2",
])("%s without a credit is stopped", (file) => {
  expect(check([file])).toContain(`${file}: nobody says who made it`);
});

test("a credit points to something that is there, and not to what is said to be ours", () => {
  expect(check([], [{ name: "Gone", files: ["packages/world/assets/gone/"] }, song])).toContain(
    '"Gone" points to packages/world/assets/gone/',
  );
  expect(check([], [song], [...ours, "packages/world/assets/music/"])).toContain("can't be in ours.ts too");
});

test("a library of the Android app needs a credit", () => {
  const gradle = `dependencies {
    implementation fileTree(include: ['*.jar'], dir: 'libs')
    implementation "androidx.core:core-splashscreen:$version"
    // implementation "old.group:thing:1"
    implementation("com.example.play:asset-delivery:2.0")
    implementation project(':capacitor-android')
}`;
  expect(libraries(gradle)).toEqual(["androidx.core:core-splashscreen", "com.example.play:asset-delivery"]);
  expect(check([], undefined, undefined, gradle)).toBe(
    "com.example.play:asset-delivery: a library of the Android app with no row in apps/web/src/about/credits.ts",
  );
});
