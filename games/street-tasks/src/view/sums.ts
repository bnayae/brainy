/** A sum reads from left to right, also inside Hebrew. */
export const ltr = (text: string) => `\u2066${text}\u2069`;
/**
 * What is wrong with the sums of a line, or nothing. Each is kept together by `ltr`, and no words come after it: they
 * would stand beside its first number, as if they belonged there. The tests of the words ask.
 */
export function unread(line: string): string {
  if (/[\d°xy]\s*[×+−–=:]\s*[\d(xy]/.test(line.replace(/\u2066[^\u2069]*\u2069/g, "")))
    return `not kept together: ${line}`;
  if (/=[^\u2069]*\u2069\s*\S/.test(line)) return `words after a sum: ${line}`;
  return "";
}
