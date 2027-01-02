import type { MenuTopic } from "@brainy/game-sdk";
import { Bag, type BagThing } from "@brainy/ui/bag";
import { badges } from "@brainy/world/sea";
import { type Rank, ranks } from "../logic";

/** What one is called, and what one showed that one can do. The names are an owner's. */
export const named: Record<Rank, { name: string; can: string; next: string }> = {
  apprentice: {
    name: "שוליית הרוח",
    can: "להפליג לבד, עם הרוח ומצידה.",
    next: "להפליג לבד, עם הרוח ומצידה",
  },
  argonaut: {
    name: "ארגונאוט",
    can: "להגיע בזיגזג למקום שהרוח באה ממנו.",
    next: "להגיע לבד, בזיגזג, למקום שהרוח באה ממנו",
  },
  tamer: {
    name: "מאלף הסערות",
    can: "להרגיש במפרש שהרוח התחלפה, ולתקן.",
    next: "לשוט לבד כשהרוח מתחלפת",
  },
  legend: {
    name: "אגדת הים",
    can: "לבחור דרך לבד, בתוך סערה ובלי סימנים.",
    next: "לבחור דרך לבד, בתוך סערה",
  },
};
export const badgeOf = (r: Rank) => badges[ranks.indexOf(r)] as string;

/** The badges that came by now, in the bag, and what the next one is for. */
export function Badges({
  have,
  open,
  onOpen,
  onClose,
}: {
  have: readonly Rank[];
  open: Rank | null;
  onOpen(r: Rank | null): void;
  onClose(): void;
}) {
  const next = ranks.find((r) => !have.includes(r));
  const waits = next && `התג הבא, ${named[next].name}: ${named[next].next}.`;
  return (
    <Bag
      title="התגים שלי"
      things={have.map((r): BagThing => ({ id: r, name: named[r].name, picture: badgeOf(r) }))}
      none={`כאן יהיו התגים על מה שלמדת לעשות. ${waits ?? ""}`}
      note={waits ?? "כל ארבעת התגים כאן."}
      open={
        open ? { id: open, name: named[open].name, picture: badgeOf(open), text: named[open].can } : undefined
      }
      onOpen={(id) => onOpen((id as Rank) ?? null)}
      onClose={onClose}
    />
  );
}
/** A sign of its own in the menu, so that they can be seen at any time. One press opens them. */
export const badgesTopic = (open: () => void): MenuTopic => ({
  id: "bag",
  name: "התיק",
  ask: "",
  words: ["תיק", "תג", "תגים", "דרגה", "badge"],
  items: [{ id: "open", name: "התגים שלי", note: "מה שלמדת לעשות בשיט", pick: open }],
});
