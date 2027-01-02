import type { PlayOptions } from "@brainy/world/town/plays";
import { Mosaic } from "@brainy/world/town/plays";

/** The one floor of light, and who works on it now. Two stations stand at it, and each cuts it in its own way. */
export interface Floor {
  tiles: Mosaic;
  /** The name of the station whose tiles are seen: the one that somebody is at, and then it stays as it was left. */
  by: string;
  dispose(): void;
}
const floors = new WeakMap<PlayOptions["stage"], Floor & { many: number }>();
/** The floor of this street. The first one who asks for it lays it, and the last one takes it away. */
export function floorOf(stage: PlayOptions["stage"], by: string): Floor {
  const there = floors.get(stage);
  if (there) {
    there.many++;
    return there;
  }
  const floor = {
    tiles: new Mosaic(stage),
    by,
    many: 1,
    dispose() {
      if (--floor.many) return;
      floors.delete(stage);
      floor.tiles.dispose();
    },
  };
  floors.set(stage, floor);
  return floor;
}
