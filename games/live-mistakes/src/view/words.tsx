import type { Pair, Which } from "../logic";

/** An English word with the sound that matters in its colour: one for what she wants, and another for what came out. */
export function Written({ pair, which, big }: { pair: Pair; which: Which; big?: boolean }) {
  const { id, hot } = pair[which];
  return <Spelled word={id} on={hot} which={which} big={big} />;
}
/** Some of its letters are lit. */
export function Spelled({
  word,
  on: [from, many],
  which,
  big,
}: {
  word: string;
  on: readonly [from: number, many: number];
  which: Which;
  big?: boolean;
}) {
  return (
    <span className="lm-word" data-which={which} data-big={big || undefined} lang="en" dir="ltr">
      {word.slice(0, from)}
      <b>{word.slice(from, from + many)}</b>
      {word.slice(from + many)}
    </span>
  );
}
