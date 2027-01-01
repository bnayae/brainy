import type { CardSet, CardsPage } from "@brainy/game-sdk";
import { Sky } from "@brainy/ui/cards";
import { useEffect, useState } from "react";
import { sets, useCards } from "./cards";

/** Everything that was collected, in every subject that has a card already. */
export default function Collection(props: CardsPage) {
  const { held } = useCards();
  const [all, setAll] = useState<CardSet[]>([]);
  useEffect(() => {
    let here = true;
    const mine = new Set(held.map((id) => id.split("/")[0] as string));
    Promise.all([...mine].flatMap((id) => sets[id]?.() ?? []))
      .then((got) => here && setAll(got.map((m) => m.default)))
      .catch(() => {
        // It can't be brought now. The way back is there, and the cards stay.
      });
    return () => {
      here = false;
    };
  }, [held]);
  return <Sky sets={all} held={held} {...props} />;
}
