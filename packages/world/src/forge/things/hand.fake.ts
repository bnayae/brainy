import { Mesh, type Vector3 } from "three";
import type { Hand, Work } from "./work";

/** A forge in which nothing takes time. It remembers where the blows landed. */
export const hand = (strikes: Vector3[][] = []): Hand => ({
  move: async (_, each) => {
    for (const k of [0, 0.5, 1]) each(k);
  },
  strike: async (at, each, onHit) => {
    strikes.push([...at]);
    for (const n of at.keys()) {
      onHit();
      each(n, 0);
      each(n, 1);
    }
  },
});
export const seen = (work: Work) => {
  const all: Mesh[] = [];
  work.group.traverseVisible((o) => {
    if (o instanceof Mesh) all.push(o);
  });
  return all;
};
