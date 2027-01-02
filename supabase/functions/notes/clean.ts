/**
 * What nobody needs to tell us is taken out of the words of a note: a phone number, a mail, an address on the net. It is done
 * on the device, before anything is sent, and once more on the server. Numbers of an exercise stay. A name can't be found
 * like this.
 */
export type Private = "phone" | "mail" | "link";
export const GONE = "•••";

const kinds: [Private, RegExp][] = [
  ["mail", /[^\s@,;:()]+@[^\s@,;:()]+\.[^\s@,;:()]+/gu],
  ["link", /(?:https?:\/\/|www\.)\S+|\b[a-z0-9-]+\.(?:com|net|org|co\.il|org\.il|me|gg)\b(?:\/\S*)?/giu],
  // A name in a network, such as @someone.
  ["link", /(?<![\p{L}\p{N}])@[\p{L}\p{N}_.]{3,}/gu],
  // It begins with a zero or a plus, or it is one long row of digits. 12 x 34, 3.14159, 1,000,000 and a 1 with nine zeros are left alone.
  ["phone", /(?<![\d.,])(?:\+|0)(?:[ \-–()]*\d){8,14}(?![\d])/gu],
  ["phone", /(?<![\d.,])(?!\d*0000)\d{9,}(?![\d.,]\d)/gu],
];

export function clean(words: string): { words: string; gone: Private[] } {
  const gone = new Set<Private>();
  let out = words;
  for (const [kind, all] of kinds)
    out = out.replace(all, () => {
      gone.add(kind);
      return GONE;
    });
  return { words: out, gone: [...gone] };
}

/** Good enough to write back to. Whether it exists, only a mail can tell. */
export const isMail = (text: string) => text.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/u.test(text);
