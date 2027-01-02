import type { Act, Comes, Id } from "./round";

/** What is in the sky over the sea. */
export interface Air {
  /** Water that nobody sees went up. */
  vapour: boolean;
  cloud: boolean;
}
export const still: Air = { vapour: false, cloud: false };

/** What is seen of it. Whoever shows it says when it is over. */
export type Show =
  | { what: "heat" }
  | { what: "lift"; enough: boolean }
  | { what: "wind"; cloud: boolean }
  | { what: "pour" }
  | { what: "fall" }
  | { what: "follow"; to: "river" | "ground" | "plant" };
export interface Outcome {
  comes: Comes;
  air: Air;
  show: Show | null;
  /** The field got its rain, or the drop found a way. */
  right: boolean;
}

/** What happens in the bay when something is done there. Water has to go up, get cold, and be brought to the mountain. */
export function happens(id: Id, air: Air, act: Act): Outcome | null {
  const out = (comes: Comes, show: Show | null, next: Partial<Air> = {}, right = false): Outcome => ({
    comes,
    show,
    air: { ...air, ...next },
    right,
  });
  if (id === "where")
    return act === "river" || act === "ground" || act === "plant"
      ? out(act, { what: "follow", to: act }, {}, true)
      : null;
  if (act === "wind")
    return air.cloud
      ? out("carried", { what: "wind", cloud: true }, still, true)
      : out("grass", { what: "wind", cloud: false });
  if (id === "missing") {
    if (act === "heat") return out("more", { what: "heat" });
    return act === "cold" ? out("sea", { what: "pour" }) : null;
  }
  if (act === "heat") return out(air.vapour ? "warm" : "rises", { what: "heat" }, { vapour: true });
  if (act !== "lift") return null;
  if (air.cloud) return out("up", null);
  return air.vapour
    ? out("cloud", { what: "lift", enough: true }, { vapour: false, cloud: true })
    : out("thin", { what: "lift", enough: false });
}
/** What is still missing for the rain. */
export const lacks = (air: Air): Act => (air.cloud ? "wind" : air.vapour ? "lift" : "heat");
