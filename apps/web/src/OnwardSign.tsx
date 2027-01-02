import { WaySign } from "@brainy/ui/explain";
import { type Town, titles } from "@brainy/world/town";
import { useOnward } from "@brainy/world/town/under";
import { useRef } from "react";

/** Where something in the street leads, in words under it. They go with it, and nobody goes there without pressing. */
export default function OnwardSign({ street }: { street: Town }) {
  const sign = useRef<HTMLButtonElement>(null);
  const to = useOnward(street, sign);
  return to && <WaySign to={titles[to] ?? ""} at={sign} onPress={() => street.goOn()} />;
}
