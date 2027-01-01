// Gives the board of the clocks, in the street of countries, something to see behind it: the map that board-back.py makes. The front
// stays as it is. After town.mjs made the street again, this runs again too.
//
//   python packages/world/model/board-back.py  (the picture)
//   node packages/world/model/board-back.mjs
import { open, save, squeeze } from "./place-file.mjs";

const NAME = "departures-back";
const file = new URL("../assets/town/countries/place.bin", import.meta.url).pathname;
const all = open(file);
const board = all.parts.find((p) => p.name === "departures");
// The board without its legs, from behind: half its width, from how low to how high, and a little behind its back.
const [wide, low, high, back] = [4.7, 2.35, 6.35, -0.415];
const P = [wide, low, back, -wide, low, back, -wide, high, back, wide, high, back];
const U = [0, 0, 1, 0, 1, 1, 0, 1];
const [p, u] = [squeeze(P, 3), squeeze(U, 2)];
all.parts = all.parts.filter((p) => p.name !== NAME);
all.parts.splice(all.parts.indexOf(board) + 1, 0, {
  name: NAME,
  sheet: "back",
  spots: board.spots,
  at: p.at,
  on: u.at,
  own: {
    P: p.data,
    U: u.data,
    S: Uint8Array.from([235, 235, 255, 255]),
    I: Uint16Array.from([0, 1, 2, 0, 2, 3]),
  },
});
const { pictures } = all.place;
if (pictures && !pictures.includes("back")) pictures.push("back");
console.log(`${Math.round(save(file, all) / 1000)} KB`);
