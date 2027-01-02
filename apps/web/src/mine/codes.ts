/**
 * The codes that open a card of thanks. Only their prints are here, and a print doesn't lead back to its code: whoever reads
 * this file can open nothing with it. The codes themselves are with the owners. A new one: tools/thanks-code.mjs.
 */
const prints: Readonly<Record<string, readonly string[]>> = {
  "thanks/jump": [
    "ce93b60449f75708cb3fc039c5f2dbecdc467219c6176376c50abb6f9678b9cb",
    "e7a03399c12ac23e581caeae7b0b7278b5ede9cee6df68d854c0a346477cbcb1",
    "4b3f4186084e970096d3b56d1cee4280d1210d64749ba7287563ba94a776a334",
    "5fc50e6d5a129bb3f3ae4f679ae394ad3919c7522d6613b92b794def004b7f80",
    "757d3aaccc50c1eadad1510facd06ecfe168110f8098a6665e8a839d23d8be6e",
  ],
};
/** Without letters and numbers that look alike, and long enough that nobody finds one by trying. */
const LETTERS = /[2-9A-HJKMNP-TV-Z]/g;
export const LONG = 12;
const TIMES = 200_000;

/** What was typed, as a code: large letters, and nothing between them. */
export const codeOf = (typed: string) => (typed.toUpperCase().match(LETTERS) ?? []).join("").slice(0, LONG);
/** As it is written: in threes of four. */
export const written = (code: string) => code.match(/.{1,4}/g)?.join("-") ?? "";

export async function printOf(card: string, code: string): Promise<string> {
  const text = new TextEncoder();
  const key = await crypto.subtle.importKey("raw", text.encode(code), "PBKDF2", false, ["deriveBits"]);
  const how = { name: "PBKDF2", hash: "SHA-256", salt: text.encode(`byebored/${card}`), iterations: TIMES };
  const bits = new Uint8Array(await crypto.subtle.deriveBits(how, key, 256));
  return [...bits].map((b) => b.toString(16).padStart(2, "0")).join("");
}
/** The card that this code opens, or undefined. It is found here on the device, and nothing is asked of the net. */
export async function cardBy(code: string, all = prints): Promise<string | undefined> {
  if (code.length !== LONG) return undefined;
  for (const [card, known] of Object.entries(all)) if (known.includes(await printOf(card, code))) return card;
  return undefined;
}
