/**
 * Helium boils at 269 degrees below zero, so for it even the coldest mountain is hot. A litre of it weighs 125 grams, and
 * as a gas at 0 degrees 0.1785 grams: about 700 times the room.
 */
export const GROWS = 700;
const AIR = 1.293;
const HELIUM = 0.1785;
/** What so many litres of liquid lift once they are a gas as warm as the air, in kilograms. */
export const lifts = (litres: number) => ((Math.max(0, litres) * GROWS) / 1000) * (AIR - HELIUM);
/** The fewest litres that lift it, in steps of the wheel. */
export const needs = (load: number, step: number) => Math.ceil(load / lifts(1) / step) * step;
/** The white cloud beside the cold pipe. Helium can't be seen: this is water out of the air, in drops. */
export const cloudOf = "water" as const;
