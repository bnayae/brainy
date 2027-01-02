/** By the usual table of nature (table 1 of the NCBI), in the order that it is written in there. */
const TABLE = "FFLLSSSSYY**CC*WLLLLPPPPHHQQRRRRIIIMTTTTNNKKSSRRVVVVAAAADDEEGGGG";
const ORDER = "TCAG";
/** Which link of a protein three letters build, in the one letter that the research gives it. A star: it ends there. */
export function buildOf(three: string): string {
  const [a = -1, b = -1, c = -1] = [...three].map((l) => ORDER.indexOf(l));
  return Math.min(a, b, c) < 0 ? "" : (TABLE[a * 16 + b * 4 + c] ?? "");
}
/** All the threes that build this link, in the order of the table. */
export const threesOf = (link: string): readonly string[] =>
  [...TABLE].flatMap((l, i) => (l === link ? [`${ORDER[i >> 4]}${ORDER[(i >> 2) & 3]}${ORDER[i & 3]}`] : []));
