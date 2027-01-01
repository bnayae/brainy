import type { GameSign } from "@brainy/game-sdk";
import type { FieldItem } from "./logic/fields/item";
import type { Item } from "./logic/item";
import type { FoxItem } from "./logic/mosaic/item";

/** What the app opens with. Everything else of the game comes only with it, so nothing but types is brought here. */
export const stage: GameSign<Item> = {
  id: "geometry-areas",
  title: "רחבות האור",
  summary: "גאומטריה: מחשבים שטח, טוענים אור ומאירים רחבה",
  game: () => import("./index"),
  view: () => import("./view/stage/Game"),
};

/** The second place where areas are learned: what divides a field, and how much is left. */
export const fields: GameSign<FieldItem> = {
  id: "geometry-fields",
  title: "השדות",
  summary: "גאומטריה: משולשים ודרכים בשדה, ומשקים בדיוק כמה שצריך",
  game: () => import("./index").then((all) => ({ default: all.fields })),
  view: () => import("./view/fields/Game"),
};

/** The third one: a mosaic of a fox, where every part is a shape with sides that lean. */
export const mosaic: GameSign<FoxItem> = {
  id: "geometry-mosaic",
  title: "הפסיפס",
  summary: "גאומטריה: מקביליות, משולשים וטרפז שבונים שועל",
  game: () => import("./index").then((all) => ({ default: all.mosaic })),
  view: () => import("./view/mosaic/Game"),
};
