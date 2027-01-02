// Takes the six circles with a triangle off the floor of the geometry neighbourhood: they look like a place to stand in and do
// nothing there. In the street of the roofs they are part of the game, and area.mjs takes them off there.
//   node packages/world/model/quiet-rings.mjs
import { open, save } from "./place-file.mjs";

const file = new URL("../assets/town/geometry/place.bin", import.meta.url).pathname;
const data = open(file);
const { floor } = data.place;
const at = String.raw`u-vec2\(-?[\d.]+,-?[\d.]+\)`;
const before = floor.paint.length;
floor.paint = floor.paint
  .replace(new RegExp(String.raw`t2=length\(${at}\);if\(t2<0\.97\).*?abs\(t2-0\.97\)\)\);`, "g"), "")
  .replace(new RegExp(String.raw`\{vec2 o=${at};float t3=.*?abs\(t3\)\)\);\}`, "g"), "");
if (floor.paint.length === before) throw new Error("There are no circles on that floor");
console.log(`${before} > ${floor.paint.length} letters, ${save(file, data)} bytes`);
