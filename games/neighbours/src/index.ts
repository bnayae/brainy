import { type ContentPack, defineGame } from "@brainy/game-sdk";
import { type Route, route } from "./logic";
import routes from "./packs/routes.json";
import { sign } from "./sign";

export type { Route } from "./logic";

export default defineGame<Route>({
  ...sign,
  subjects: ["גיאוגרפיה", "ביולוגיה"],
  skills: [
    { id: "who-breathes-air", name: "יודעים מי בים נושם אוויר, ולפי מה", needs: [] },
    { id: "neighbours", name: "מכירים מדינות שכנות", needs: [] },
  ],
  ages: { from: 7 },
  players: { min: 1, max: 1 },
  ownScreen: true,
  item: route,
  packs: [routes] as ContentPack<unknown>[] as ContentPack<Route>[],
});
