/**
 * What the metal of the shield would have cost a soldier of Athens, about 430 BC. It is worked out here and not guessed:
 *
 * - The shield of a soldier weighed about 7 kg: en.wikipedia.org/wiki/Aspis (6.5 to 8).
 * - Three parts of it are gold and one is silver: games/bronze-forge/src/packs/shield.json.
 * - Gold was worth about 13 times its weight in silver (1 to 13.3 in the coins of the Persian kings, 1 to 13 in general):
 *   iranicaonline.org/articles/daric.
 * - A soldier, and a skilled worker too, got one drachma a day, and it held a little over 4.3 g of silver:
 *   en.wikipedia.org/wiki/Tetrobol.
 *
 * That is about 45 years with no day off, and about 41 if gold was worth only 12 times as much. So it is rounded down,
 * and on the screen it always says "about".
 */
const SHIELD = { grams: 7000, gold: 3 / 4 };
const GOLD_IN_SILVER = 13.3;
const DRACHMA = 4.3;
const DAYS = 365;
const silver = SHIELD.grams * (SHIELD.gold * GOLD_IN_SILVER + (1 - SHIELD.gold));
/** In whole tens of years. */
export const YEARS = Math.floor(silver / DRACHMA / DAYS / 10) * 10;
