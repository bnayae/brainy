import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Order, order } from "./logic";
import orders from "./packs/orders.json";

export type { Order } from "./logic";

export default defineGame<Order>({
  id: "bronze-forge",
  title: "הנפחייה של הפייסטוס",
  summary: "מיתולוגיה וכימיה: יוצקים ברונזה ביחס הנכון, ומשלימים ענק",
  subjects: ["מיתולוגיה", "כימיה", "חשבון"],
  skills: [
    { id: "ratio-parts", name: "יחס בין שני חלקים", needs: ["times-table"] },
    { id: "ratio-bigger", name: "מגדילים ושומרים על היחס", needs: ["ratio-parts"] },
    { id: "ratio-whole", name: "מהכמות כולה אל החלקים", needs: ["ratio-bigger"] },
  ],
  ages: { from: 9 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: order,
  packs: [orders] as ContentPack<unknown>[] as ContentPack<Order>[],
  load: () => import("./view/Game"),
});
