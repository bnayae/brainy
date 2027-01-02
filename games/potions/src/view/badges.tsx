import type { MenuTopic } from "@brainy/game-sdk";
import { Bag } from "@brainy/ui/bag";
import { badge } from "@brainy/world/potions";

/** What one is called who can tell how all three potions work. The name is the owners' to change. */
export const BADGE = "מבין בשיקויים";
const CAN = "להסביר איך שלושת השיקויים עובדים, ולהכין בדיוק את מה שצריך.";

/** The badge, in the bag, and before it came what it is for. */
export function Badges({
  have,
  open,
  onOpen,
  onClose,
}: {
  have: boolean;
  open: boolean;
  onOpen(open: boolean): void;
  onClose(): void;
}) {
  const it = { id: "potions", name: BADGE, picture: badge };
  return (
    <Bag
      title="התג שלי"
      things={have ? [it] : []}
      none={`כאן יהיה התג ${BADGE}. הוא בא כשיודעים להסביר את האור, את הקרח החם ואת הצבע.`}
      note={have ? "התג נשאר שלך תמיד." : ""}
      open={open && have ? { ...it, text: CAN } : undefined}
      onOpen={(id) => onOpen(!!id)}
      onClose={onClose}
    />
  );
}
/** A sign of its own in the menu, so that it can be seen at any time. */
export const badgesTopic = (open: () => void): MenuTopic => ({
  id: "bag",
  name: "התיק",
  ask: "",
  words: ["תיק", "תג", "תגים", "badge"],
  items: [{ id: "open", name: "התג שלי", note: BADGE, pick: open }],
});
