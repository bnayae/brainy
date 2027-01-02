import type { Act, Comes, Round } from "./round";

/** What is in the sky over the sea. */
export interface Air {
  /** Water that nobody sees went up. */
  vapour: boolean;
  cloud: boolean;
}
export const still: Air = { vapour: false, cloud: false };

/** What is seen of it, and what comes of that by itself. Whoever shows it says when all of it is over. */
export type Show = One & { after?: readonly One[] };
type One =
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
export function happens({ kind, needs }: Pick<Round, "kind" | "needs">, air: Air, act: Act): Outcome | null {
  const out = (comes: Comes, show: Show | null, next: Partial<Air> = {}, right = false): Outcome => ({
    comes,
    show,
    air: { ...air, ...next },
    right,
  });
  if (kind === "where")
    return act === "river" || act === "ground" || act === "plant"
      ? out(act, { what: "follow", to: act }, {}, !needs || needs === act)
      : null;
  if (act === "wind")
    return air.cloud
      ? out("carried", { what: "wind", cloud: true }, still, true)
      : out("grass", { what: "wind", cloud: false });
  if (kind === "missing") {
    // Once what was missing is there, the rest comes by itself.
    const carries: One = { what: "wind", cloud: true };
    const grows: One = { what: "lift", enough: true };
    if (act === "heat" && air.cloud) return out("more", { what: "heat" });
    if (act === "heat" && air.vapour) return out("warm", { what: "heat" });
    if (act === "heat") return out("rises", { what: "heat", after: [grows, carries] }, still, true);
    if (act !== "cold") return null;
    if (air.cloud) return out("sea", { what: "pour" });
    return air.vapour
      ? out("cloud", { ...grows, after: [carries] }, still, true)
      : out("thin", { what: "lift", enough: false });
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
/** What is there when a question about what is missing begins: everything up to it. */
export const before = (needs: Act | undefined): Air => ({
  vapour: needs === "cold",
  cloud: needs === "wind",
});
