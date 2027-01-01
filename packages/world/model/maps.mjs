// Takes the pictures of the places from above into the app, for the near map.
//
//   node packages/world/model/maps.mjs BIRDS
//
// BIRDS holds NAME.webp and NAME.json for each place, that design/2026-12-30-painted/view/bird.mjs made. What comes out is
// packages/world/assets/town/maps/NAME.webp and src/town/maps.json: how big each picture is, where on it the gates stand,
// and how a point of the ground gets onto it. After a gate has moved, this runs again.
// A new place finds its own corner in the city (src/town/atlas.ts), and atlas.py puts the soft picture over all of them.
import { spawnSync } from "node:child_process";
import { copyFileSync, readdirSync, readFileSync, writeFileSync } from "node:fs";
import { gunzipSync } from "node:zlib";
import { spots } from "../src/ways/spots.ts";

const [, , BIRDS] = process.argv;
if (!BIRDS) throw new Error("node packages/world/model/maps.mjs BIRDS");
const town = new URL("../assets/town/", import.meta.url).pathname;
const list = new URL("../src/town/maps.json", import.meta.url).pathname;
/** The places that have no new picture stay as they are. */
const maps = JSON.parse(readFileSync(list, "utf8"));
for (const file of readdirSync(BIRDS).filter((f) => f.endsWith(".json"))) {
  const name = file.slice(0, -5);
  const [w, h, ...m] = JSON.parse(readFileSync(`${BIRDS}/${file}`, "utf8"));
  const raw = gunzipSync(readFileSync(`${town}${name}/place.bin`));
  const { place } = JSON.parse(raw.subarray(4, 4 + raw.readUInt32LE(0)).toString());
  const on = (x, z) => {
    const [a, b, , d] = [0, 1, 2, 3].map((i) => m[i] * x + m[8 + i] * z + m[12 + i]);
    return [(a / d + 1) / 2, (1 - b / d) / 2].map((v) => Math.round(v * 1e4) / 1e4);
  };
  copyFileSync(`${BIRDS}/${name}.webp`, `${town}maps/${name}.webp`);
  maps[name] = {
    size: [w, h],
    ground: [0, 1, 3].map((i) => [m[i], m[8 + i], m[12 + i]]),
    start: on(place.start[0], place.start[1]),
    gates: Object.fromEntries(
      place.gates.map(({ to, x, z }) => {
        // Where one stands before it: some of them are part of a house.
        const way = spots[name]?.[to];
        return [
          to,
          way && !way.sleeps
            ? on(way.x + 1.6 * Math.sin(way.turn), way.z + 1.6 * Math.cos(way.turn))
            : on(x, z),
        ];
      }),
    ),
  };
}
writeFileSync(list, `${JSON.stringify(Object.fromEntries(Object.entries(maps).sort()), null, 2)}\n`);
const { status } = spawnSync("python3", [new URL("atlas.py", import.meta.url).pathname], {
  stdio: "inherit",
});
if (status) throw new Error("atlas.py didn't run: the soft picture around the places is still the old one");
