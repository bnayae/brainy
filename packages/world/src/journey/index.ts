import type { Files } from "../ahead";
import { Canyon } from "./canyon/canyon";
import { Inlet } from "./inlet/inlet";
import { Yard } from "./mexico/yard";
import { journey } from "./place";
import { Ride } from "./ride";
import { SeaWindow } from "./sea/window";

export { Canyon, type CanyonSight, type Layer, type Near, type Past } from "./canyon/canyon";
export type { Pin, Sight, Way } from "./globe";
export { Inlet, type InletSight } from "./inlet/inlet";
export type { Close } from "./inlet/near";
export type { Inside, Room } from "./inside";
export { Journey } from "./journey";
export type { By } from "./lines";
export { blowsOf } from "./mexico/paper";
export { type Card, type Cut, type Edge, Yard, type YardSight } from "./mexico/yard";
export { aboard, floor, journey, view } from "./place";
export { BREATHES, type Kind, type SeaSight, SeaWindow } from "./sea/window";
/** What the window under the sea is made of. */
export const seaFiles = (): Files => SeaWindow.files();
/** And the yard in Mexico. */
export const yardFiles = (): Files => Yard.files();
/** And the canyon in the United States. */
export const canyonFiles = (): Files => Canyon.files();
/** And the canoe on the coast of Canada. */
export const inletFiles = (): Files => Inlet.files();
/** All that the place is made of, for whoever brings it before one gets here. */
export const journeyFiles = (): Files => [journey.file, ...Object.values(journey.pictures), ...Ride.files()];
