/**
 * Which skills a task teaches, by the place it is in and its name there. It is known only here: a game says how it goes,
 * and not what is made of it. A test goes over every task there is, so that none is forgotten (path.test.ts).
 */
type Of = readonly (string | readonly [RegExp, ...string[]])[];

/** Two tasks that one solved alone light it. A name that begins like the skill is enough. */
export const solved: Readonly<Record<string, Of>> = {
  times: [
    "apples-take",
    "apples-ten",
    "apples-took",
    "apples-rows",
    "apples-near",
    "berries-both",
    "berries-ten",
    "berries-three",
    "berries-tens",
    "berries-near",
    [/^light-(2[78]|[3-7]\d)/, "times-table", "times-from-known"],
    [/^light-/, "times-table"],
    [/^everywhere-/, "times-homes"],
    [/^floors-/, "times-missing"],
    "fruit-half",
    "fruit-split",
    "fruit-near",
    [/^fruit-([12]\d|30)-/, "fruit-rows"],
    [/^fruit-/, "fruit-large"],
  ],
  harbour: [
    "ferry-boats",
    "ferry-full",
    "ferry-rope",
    "ferry-last",
    "ferry-back",
    [/^tens-/, "divide-long"],
    // How one knows that it is right is asked after each of them, and it is the times table.
    [/^(14-4|11-3|13-2|17-3|18-4|23-4|14-3|21-4)$/, "divide-rest", "divide-check"],
    [/^(ones-)?\d+-\d+(=\d+)?$/, "divide-equal", "divide-check"],
    [/^rest-/, "divide-rest", "divide-check"],
  ],
  fractions: [
    [/^(fountain-)?(wet|dry)-\d-8/, "fraction-part"],
    [/^(fountain-)?(wet|dry)-/, "fraction-part", "fraction-eighths"],
    [/^wall-/, "fraction-equal"],
    [/^boats-/, "fraction-compare"],
    [/^barrels-fill-/, "fraction-rest"],
    [/^barrels-/, "fraction-add-same"],
    [/^towers-/, "fraction-common"],
    [/^butterfly-/, "fraction-butterfly"],
    [/^bridge-/, "fraction-number"],
    [/^lights-/, "fraction-hundred"],
    [/^lanterns-/, "fraction-order"],
    // Whoever knows the pies goes on at the same table to sums, and so at the ditch.
    [/^pies-(together|away)-/, "fraction-mixed-sums"],
    [/^pies-/, "fraction-mixed"],
    [/^mosaic-(part|.*-times)-/, "fraction-times"],
    [/^mosaic-/, "fraction-of-amount"],
    [/^boards-left-/, "fraction-divide-rest"],
    [/^boards-/, "fraction-divide"],
  ],
  biology: [
    [/^fill-/, "dna-pairs", "dna-sides"],
    [/^changed-/, "dna-change"],
    "nights-change",
    "nights-fair",
    "nights-read",
    "nights-dose",
    "nights-design",
  ],
  countries: [
    "heights-shape",
    "heights-steep",
    "heights-climb",
    "heights-sea",
    "heights-side",
    "hours-sky",
    "hours-clock",
    [/^hours-/, "hours-degrees", "hours-reckon"],
    "plates-make",
    "plates-comes",
    [/^plates-(sinks|fire)-/, "plates-sinks"],
    "plates-years",
    [/^plates-(far|long)-/, "plates-years"],
    "plates-quakes",
    "sizes-where",
    "sizes-times",
    "sizes-real",
    "sizes-way",
    [/^sizes-/, "sizes-larger"],
    "trove-map",
    [/^trove-steps-/, "trove-compass"],
    "trove-turned",
    "trove-scale",
    "trove-seen",
    [/^plant-/, "climate-plants"],
    [/^weather-/, "climate-latitude"],
    [/^sun-/, "climate-sun"],
    [/^peak-/, "climate-height"],
  ],
  geometry: ["doors-name", "doors-sides", "doors-not", "doors-angles", "doors-floor"],
  square: [
    [/^jets-next-add-/, "jets-next"],
    [/^jets-gap-add-/, "jets-gap"],
    [/^jets-.*-times-/, "jets-times"],
    [/^jets-.*-grow-/, "jets-grow"],
    "jets-far",
    [/^cafe/, "unknown-number"],
  ],
  chemistry: [
    [/^drops-/, "acid-base"],
    [/^count-/, "acid-parts"],
    [/^before-/, "metals-acid"],
    [/^(metals|unknown)[-_]/, "metals-order"],
    [/^foam-/, "what-speeds"],
    [/^silver-/, "metal-swap"],
  ],
  roofs: [[/^(practice|test)$/, "right-angle", "triangle-kinds"]],
  stage: [
    [/^count$/, "area-count"],
    [/^rows$/, "area-rows"],
    [/^(edge|lengths)$/, "area-rectangle"],
    [/^big$/, "area-big"],
    [/^corner$/, "area-corner"],
    [/^slant$/, "area-parallelogram"],
    [/^(half|triangle)$/, "area-half"],
    [/^trapezoid$/, "area-trapezoid"],
    // A test goes over all that came before it, so it says nothing of one of them alone.
    [/^test$/],
  ],
  fields: [[/^half$/, "area-half"], [/^(road|cross)$/, "area-road"], [/^peak$/, "area-triangle"], [/^test$/]],
  mosaic: [[/^(body|tail|hip|head|tip|leg|test)$/, "area-compose"]],
};

/** The same, but each of these has several questions, so one counts only when it is over. */
export const rounds: Readonly<Record<string, Of>> = {
  body: [[/^(thigh|arm|hand|ribs|skull)$/, "bones-names", "bones-same"]],
  forge: [
    [/^(foot|shin|thigh)$/, "ratio-parts"],
    [/^(belly|shoulder|upper)$/, "ratio-bigger"],
    [/^(fore|face)$/, "ratio-whole"],
    // The plates that are made up after the giant is whole, by what is given.
    [/^made-(base|extra)-/, "ratio-bigger"],
    [/^made-total-/, "ratio-whole"],
    [/^test$/],
  ],
  // A potion is a few tasks, one after the other.
  potions: [
    [/^light$/, "chemistry-warm-is-faster", "chemistry-halving"],
    [/^ice$/, "chemistry-crystal-grows", "chemistry-even-pace"],
    [/^colour$/, "chemistry-what-is-left", "chemistry-tenfold"],
  ],
};

/** What is one whole discovery: whoever went through it to its end has it, however many tries it took. */
export const whole: Readonly<Record<string, Of>> = {
  biology: [
    [/^cell$/, "dna-where"],
    [/^copy$/, "dna-copies", "dna-new"],
    [/^jelly$/, "dna-threes"],
    [/^(eyes|skin|hair)$/, "dna-says", "dna-many"],
    [/^melanin$/, "dna-amount", "dna-balance"],
    [/^kin$/, "dna-compares", "dna-branches"],
  ],
  rain: [
    [/^bring$/, "water-vapour", "clouds"],
    // The same scene asks for another thing each time: what is missing is what one understood.
    [/^missing$/, "mountain-rain"],
    [/^missing-heat$/, "water-vapour"],
    [/^missing-cold$/, "clouds"],
    [/^where(-(air|slow|sea))?$/, "water-returns"],
  ],
  vessel: [[/^(right|left)-/, "blood-flows", "body-signals", "vessels-narrow", "cells-leave"]],
  mirrors: [
    [/^three-tree$/, "english-tongue-and-teeth"],
    [/^pen-pan$/, "english-open-mouth"],
    [/^coat-goat$/, "english-humming-throat"],
    [/^ship-sheep$/, "english-long-and-short"],
    [/^think-sink$/, "english-words-apart"],
    // The mouths that lie over each other.
    [/^(beg-bag-bug|pen-pan-cat)$/, "english-open-mouth"],
    [/^sheep-ship$/, "english-long-and-short"],
  ],
  race: [
    [/^(ship-sheep|cap-cup|ball-bowl|bag-bug|pen-pan)$/, "english-hear-vowels"],
    [/^(three-tree|vet-wet|win-wing|light-right|fan-van|sip-zip|jet-yet)$/, "english-hear-consonants"],
  ],
  physics: [
    [/^(first|twins)$/, "fall-together"],
    [/^next$/, "fall-faster"],
    [/^around$/, "fall-around"],
    // The cart with the balloon: whoever pushes is pushed back.
    [/^(puff|wall|stones|size)$/, "push-back"],
    // What floats and what holds on a slope is told there, and isn't a skill of this street yet.
    [/^(story|float|same|layer|grain|tilt|start|load|dare)$/],
  ],
  sea: [
    [/^three-heads$/, "repeating-pattern"],
    [/^other-order$/, "lead-time"],
    [/^first-way$/, "cycle-on-a-clock"],
    [/^(longer-way|two-gulps)$/, "fits-in-the-gap"],
  ],
  winds: [
    [/^behind$/, "wind-pushes"],
    [/^beside$/, "trims-a-sail"],
    // Close to the wind the sail pushes mostly aside, and only what the keel leaves of it drives the boat.
    [/^close$/, "angle-to-the-wind", "balance-of-forces"],
    [/^turning-wind$/, "trims-a-sail", "angle-to-the-wind"],
    [/^(one-turn|strait|storm)$/, "plans-a-zigzag"],
  ],
  potions: [
    [/^(need|mend|gone|fast)$/, "chemistry-warm-is-faster"],
    [/^half$/, "chemistry-halving"],
    [/^(last|meet)$/, "chemistry-crystal-grows"],
    [/^when$/, "chemistry-even-pace"],
    [/^(left|hid|even|rules)$/, "chemistry-what-is-left"],
    [/^water$/, "chemistry-tenfold"],
    // The warmth of the ice is told there, and isn't a skill of the room.
    [/^(heat|melt)$/],
  ],
  mine: [
    [/^(enters|moved)$/, "warm-air-rises"],
    [/^(turns|door)$/, "wind-easy-way"],
    [/^half$/, "gauge-by-halves"],
    // Three tunnels and the wind for only one of them: the floors before it together.
    [/^wash$/, "lead-the-wind"],
    // What one sees, hears or shares out on the way, and isn't a skill of the mine.
    [/^(feather|crews|down|cage|listen|tired|first)$/],
  ],
};

const find = (all: Of | undefined, at: string) => {
  for (const one of all ?? []) {
    if (typeof one === "string") {
      if (at.startsWith(`${one}-`) || at === one) return [one];
      continue;
    }
    const [like, ...skills] = one;
    if (like.test(at)) return skills;
  }
};
/** What a task teaches, and what shows that it is understood: an answer, a round that is over, or one whole discovery. */
export interface Taught {
  skills: readonly string[];
  by: "right" | "round" | "whole";
}
/** Undefined for what nobody knows here. */
export function taughtBy(place: string, at: string): Taught | undefined {
  for (const [by, all] of [
    ["whole", whole],
    ["round", rounds],
    ["right", solved],
  ] as const) {
    const skills = find(all[place], at);
    if (skills) return { skills, by };
  }
}

/**
 * Where each street keeps how far one is in it: the name it keeps it under, where in that, and what is behind whoever is
 * above each level. So whoever played before the lanterns were here finds theirs.
 */
export const ladders: readonly (readonly [
  keeps: string,
  at: readonly string[],
  levels: readonly string[],
])[] = [
  ["times-house", [], ["times-table", "", "times-from-known", "times-homes"]],
  ["times-house", ["beside", "fruit"], ["fruit-rows", "fruit-large", "fruit-half", "fruit-split"]],
  ["times-house", ["beside", "apples"], ["apples-take", "apples-ten", "apples-took", "apples-rows"]],
  ["times-house", ["beside", "berries"], ["berries-both", "berries-ten", "berries-three", "berries-tens"]],
  ["harbour-share", [], ["divide-equal", "divide-check", "divide-rest", "divide-long"]],
  ["harbour-share", ["beside", "ferry"], ["ferry-boats", "ferry-full", "ferry-rope", "ferry-last"]],
  ["fractions-street", ["fountain"], ["fraction-part", "fraction-eighths"]],
  ["fractions-street", ["wall"], ["", "", "fraction-equal"]],
  ["fractions-street", ["boats"], ["", "", "fraction-compare"]],
  ["fractions-street", ["barrels"], ["", "fraction-add-same", "fraction-rest"]],
  ["fractions-street", ["towers"], ["", "fraction-common"]],
  ["fractions-street", ["butterfly"], ["", "fraction-butterfly"]],
  ["fractions-street", ["bridge"], ["", "", "fraction-number"]],
  ["fractions-street", ["pies"], ["", "fraction-mixed"]],
  ["fractions-street", ["mosaic"], ["", "fraction-of-amount", "fraction-times"]],
  ["fractions-street", ["boards"], ["", "", "fraction-divide"]],
  ["garden-helix", [], ["dna-pairs", "", "dna-sides", "dna-change"]],
  ["garden-helix", ["pots", "nights"], ["nights-change", "nights-fair", "nights-read", "nights-dose"]],
  ["lands-grow", [], ["climate-plants", "", "climate-latitude", "climate-sun"]],
  ["lands-grow", ["beside", "hours"], ["hours-sky", "hours-degrees", "", "hours-reckon"]],
  ["lands-grow", ["beside", "sizes"], ["sizes-larger", "sizes-where", "sizes-times", "sizes-real"]],
  ["lands-grow", ["beside", "trove"], ["trove-map", "trove-compass", "trove-turned", "trove-scale"]],
  ["lands-grow", ["beside", "heights"], ["heights-shape", "heights-steep", "heights-climb", "heights-sea"]],
  ["lands-grow", ["beside", "plates"], ["plates-make", "plates-comes", "plates-sinks", "plates-years"]],
  ["geometry-doors", ["doors"], ["doors-name", "doors-sides", "doors-not", "doors-angles"]],
  ["cafe-riddle", ["beside", "jets"], ["jets-next", "jets-gap", "jets-times", "jets-grow"]],
  ["experiment-table", [], ["acid-base", "acid-parts", "metals-acid", "", "metals-order", "what-speeds"]],
];
