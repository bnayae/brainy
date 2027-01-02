// Makes a code of thanks for a card, and its print: node tools/thanks-code.mjs thanks/jump. The print goes into
// apps/web/src/mine/codes.ts. The code goes only to the owners, and never into the repository.
import { pbkdf2Sync, randomInt } from "node:crypto";

const card = process.argv[2];
if (!/^thanks\/[a-z-]+$/.test(card ?? "")) {
  console.error("Usage: node tools/thanks-code.mjs thanks/<card>");
  process.exit(1);
}
const LETTERS = "23456789ABCDEFGHJKMNPQRSTVWXYZ";
const code = Array.from({ length: 12 }, () => LETTERS[randomInt(LETTERS.length)]).join("");
console.log("code: ", code.match(/.{4}/g).join("-"));
console.log("print:", pbkdf2Sync(code, `byebored/${card}`, 200_000, 32, "sha256").toString("hex"));
