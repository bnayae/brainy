import type { Cut } from "./cutouts";

// The face of the monkey was painted five times, and what is between two of them wasn't. So it goes from one to the other
// as a face does: the lids come down, a mouth closes or opens, and the painting changes while the eyes are shut.

/** What its face does: it smiles, its mouth is open, it is happy with its eyes shut, or it thinks. */
export type Face = "smile" | "open" | "happy" | "thinks";
/** One head as it is drawn: with its eyes shut, and over that what is seen once they are open. */
export interface Head {
  shut: Cut;
  wakes: Cut;
  /** How far its eyes and its mouth are open, from 0 to 1. */
  lids: number;
  mouth: number;
  /** Its chin goes down with the mouth. */
  chin: boolean;
}
/** They were painted in two goes, and in each of them the heads lie over each other exactly. */
const HEADS: Record<Face, Pick<Head, "shut" | "wakes" | "chin">> = {
  smile: { shut: "blink", wakes: "smile", chin: false },
  open: { shut: "happy", wakes: "open", chin: true },
  happy: { shut: "happy", wakes: "open", chin: true },
  thinks: { shut: "happy", wakes: "thinks", chin: false },
};
/** So long its eyes take to shut and to open again, its mouth to open, and one painting to go over into the other. */
const SHUTS = 0.08;
const OPENS = 0.13;
const SAYS = 0.15;
const FADES = 0.09;
/** Whoever is glad shuts their eyes for a moment, looks again, and shuts them once more. */
const GLAD = 2.7;
const SEES = 1.05;

const goes = (from: number, to: number, by: number) =>
  from < to ? Math.min(to, from + by) : Math.max(to, from - by);

export class Mien {
  #head = HEADS.smile;
  #was: Cut | null = null;
  #fades = 0;
  #lids = 1;
  #mouth = 0;
  #glad = 0;
  /** `jaw`: how far its mouth is open, when that is what it does. */
  step(dt: number, want: Face, blinks: boolean, jaw: number, calm: boolean) {
    this.#glad = want === "happy" ? this.#glad + dt : 0;
    const face = !calm && want === "happy" && jaw < 0.2 && this.#glad % GLAD > SEES ? "smile" : want;
    const to = HEADS[face];
    const other = to.wakes !== this.#head.wakes;
    const lids = other || blinks || face === "happy" ? 0 : 1;
    const mouth = other || !to.chin ? 0 : Math.min(1, jaw);
    if (calm) {
      this.#head = to;
      this.#lids = face === "happy" ? 0 : 1;
      this.#mouth = to.chin ? Math.min(1, jaw) : 0;
      return;
    }
    this.#lids = goes(this.#lids, lids, dt / (lids ? OPENS : SHUTS));
    this.#mouth = goes(this.#mouth, mouth, dt / SAYS);
    this.#fades = Math.max(0, this.#fades - dt / FADES);
    if (!other || this.#lids > 0 || this.#mouth > 0) return;
    if (to.shut !== this.#head.shut) {
      this.#was = this.#head.shut;
      this.#fades = 1;
    }
    this.#head = to;
  }
  get head(): Head {
    return { ...this.#head, lids: this.#lids, mouth: this.#head.chin ? this.#mouth : this.#lids };
  }
  /** The one that is still seen a little while the painting changes. */
  get was(): { shut: Cut; seen: number } | null {
    return this.#was && this.#fades > 0 ? { shut: this.#was, seen: this.#fades } : null;
  }
}
