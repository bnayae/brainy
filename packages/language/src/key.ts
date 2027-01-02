/**
 * What a Hebrew text is called in the files of the other languages: short, and made of the text itself. Whoever changes
 * the Hebrew changes its key too, so an old translation can never stand under a new sentence.
 */
export function keyOf(text: string): string {
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i++) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  return (a >>> 0).toString(36);
}

/** The pieces of a text with what stands between them numbered: `יש {0} תפוחים`. The same in the build and in the app. */
export const joined = (pieces: readonly string[]): string =>
  pieces.map((p, i) => (i ? `{${i - 1}}${p}` : p)).join("");
