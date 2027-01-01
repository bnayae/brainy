import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type FoxItem, item } from "./logic/mosaic/item";
import pack from "./packs/mosaic.json";
import { mosaic as sign } from "./sign";

/** The third one: a mosaic of a fox, where every part is a shape with sides that lean. */
export default defineGame<FoxItem>({
  ...sign,
  subjects: ["חשבון", "גאומטריה"],
  skills: [
    {
      id: "area-compose",
      name: "צורה שבנויה מכמה צורות",
      needs: ["area-triangle", "area-parallelogram", "area-trapezoid"],
    },
  ],
  ages: { from: 10 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item,
  packs: [pack] as ContentPack<unknown>[] as ContentPack<FoxItem>[],
});
