import { WaySign } from "@brainy/ui/explain";
import type { Town } from "@brainy/world/town";
import { useOnward } from "@brainy/world/town/under";
import { useRef } from "react";

/** The name of what hangs over the furnace, for its sign and for the button beside it. */
export const TABLE = "הטבלה המחזורית";
/** Under the table of sparks: where it leads. Nobody goes there without pressing. */
export default function TableSign({ town }: { town: Town }) {
  const sign = useRef<HTMLButtonElement>(null);
  return useOnward(town, sign) && <WaySign to={TABLE} at={sign} onPress={() => town.goOn()} />;
}
