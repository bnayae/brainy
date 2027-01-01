/** The paints of the street of the body (paint.ts). The file of its shapes names them by their number here. */
export const kinds = [
  "plain",
  "stone",
  "window",
  "lit",
  "tiles",
  "greenhouse",
  "panel",
  "grass",
  "bone",
  "brain",
  "strip",
  "muscle",
  "vessel",
  "brass",
  "lamp",
  "glow",
] as const;
export type Kind = (typeof kinds)[number];
