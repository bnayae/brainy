import { pieces } from "./town/lab/elements";

/** What something is made of, in letters: each element in its colour, and how many of it a little lower. */
export const Formula = ({ of }: { of: string }) => (
  <bdi dir="ltr">
    {pieces(of).map(({ text, colour, low }, i) => {
      const As = low ? "sub" : "span";
      return (
        // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of one formula never move.
        <As key={i} style={{ color: colour }}>
          {text}
        </As>
      );
    })}
  </bdi>
);
