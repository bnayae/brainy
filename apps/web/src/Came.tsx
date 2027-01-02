import type { Card, CardSet } from "@brainy/game-sdk";
import { useBack } from "@brainy/ui";
import { Found } from "@brainy/ui/cards";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { sets, useCards } from "./cards";
import "./came.css";

/** A card that came for the whole of a game, over the game. */
export default function Came({ id, onClose }: { id: string; onClose(): void }) {
  const { held } = useCards();
  const [it, setIt] = useState<{ card: Card; set: CardSet }>();
  useBack(it ? 1 : 0, onClose);
  useEffect(() => {
    let here = true;
    sets[id.split("/")[0] as string]?.().then(
      ({ default: set }) => {
        const card = set.cards.find((c) => c.id === id);
        if (here && card) setIt({ card, set });
      },
      () => {
        // It can't be shown now. It waits in the sky of one's own place.
      },
    );
    return () => {
      here = false;
    };
  }, [id]);
  return it
    ? createPortal(
        <div className="b-came">
          <Found {...it} held={held} onClose={onClose} />
        </div>,
        document.body,
      )
    : null;
}
