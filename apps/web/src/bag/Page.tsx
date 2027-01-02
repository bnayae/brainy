import type { BagPage } from "@brainy/game-sdk";
import { Bag } from "@brainy/ui/bag";
import { useState } from "react";
import { Stones } from "../wishes/Pocket";
import { stones } from "../wishes/stones";
import { he } from "../wishes/words";
import { read } from ".";
import { addedIn } from "./store";
import { type Area, things } from "./things";

const nameOf = (id: string, many: number) => {
  const { one, many: more } = things[id] ?? { one: id, many: id };
  return many === 1 ? one : `${many} ${more}`;
};
/** What is in the bag from one area. The others get their windows here once there is something to find in them. */
export default function Page({
  area,
  there,
  open,
  onOpen,
  onClose,
  comes,
  give,
}: BagPage & { area: Area; there(place: string): boolean }) {
  // It stands still while one looks at it, and what is given leaves it only on the way out.
  const [bag] = useState(read);
  const mine = area.all.flatMap((id) => {
    const many = bag.held[id] ?? 0;
    const thing = things[id];
    return many && thing ? [{ id, name: nameOf(id, many), picture: thing.picture }] : [];
  });
  const added = addedIn(bag);
  const [held] = useState(stones);
  const thing = open ? things[open] : undefined;
  const inside = thing?.inside;
  const on = inside && there(inside.on.to) ? inside.on : undefined;
  return (
    <Bag
      title="התיק שלי"
      week={added ? (added === 1 ? "השבוע נוסף דבר אחד" : `השבוע נוספו ${added} דברים`) : undefined}
      things={mine}
      none="כאן יהיה מה שמוצאים בדרך."
      note={bag.held.milk ? area.host.after : area.host.before}
      comes={comes}
      pocket={held.length ? { name: he.stones.pocket, what: <Stones held={held} /> } : undefined}
      open={
        open && thing
          ? {
              id: open,
              name: inside?.title ?? nameOf(open, bag.held[open] ?? 1),
              picture: thing.picture,
              text: thing.about,
              give:
                give?.what.includes(open) && bag.held[open]
                  ? { name: give.to, go: () => give.go(open) }
                  : undefined,
              inside: inside && {
                per: inside.per,
                parts: inside.parts,
                source: inside.source,
                on: on && { name: on.name, go: () => location.assign(`#/place/${on.to}`) },
              },
            }
          : undefined
      }
      onOpen={onOpen}
      onClose={onClose}
    />
  );
}
