/** The positions whose light is worked out ahead. The mouth at rest is open wide, for the way in. A sound is shown as it is said: teeth closed or nearly so, and clear, so that the tongue is seen through them. */
export const SHOWN = ["th", "s", "r", "sh", "ee", "i", "e", "a", "u", "p", "t", "n", "k", "o", "ook", "oo", "v", "l"];
export const BORROW = ["oa", "w", "m", "ng", "dh", "f", "z", "h", "ch", "j", "zh", "y", "oc", "uc", "tu", "g"]; // these borrow the light of another one (lit in sounds.js)
export const POSES = (S, opened, list = SHOWN) => { const o = { rest: opened(S.rest), easy: S.easy }; for (const k of list) { if (S[k].via) o[k + "0"] = { ...S[k], tongue: S[k].via }; o[k] = S[k]; } if (list === SHOWN) for (const k of BORROW) o[k] = S[k]; return o; };
