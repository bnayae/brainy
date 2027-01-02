/** A number, such as 7, 0.45, 30%, 3⁄4 or 1 3⁄4, or what is asked for. */
const NUMBER = "(?:(?:\\d+ )?\\d+⁄\\d+|\\d+(?:\\.\\d+)?%?|\\?)";
const SIGN = "[+−×:=<>÷]";
/** Numbers with signs between them. */
const SUM = new RegExp(`(${NUMBER}(?: ${SIGN} ${NUMBER})+)`);
const FRACTION = /((?:\d+ )?\d+⁄\d+)/;

/** A piece of a line of words. `sum` is read from the left, as in any book, also inside Hebrew. */
export interface Piece {
  text: string;
  sum: boolean;
}
export const piecesOf = (line: string): Piece[] =>
  line
    .split(SUM)
    .map((text, i) => ({ text, sum: i % 2 > 0 }))
    .filter((p) => p.text);

/** A piece of a piece: words as they are, or a fraction that is drawn with one number over the other. */
export type Figure = string | { whole?: string; n: string; of: string };
export const figuresOf = (text: string): Figure[] =>
  text
    .split(FRACTION)
    .filter(Boolean)
    .map((t) => {
      const [, whole, n, of] = /^(?:(\d+) )?(\d+)⁄(\d+)$/.exec(t) ?? [];
      return n && of ? { ...(whole ? { whole } : {}), n, of } : t;
    });
