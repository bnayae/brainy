import { Button, Card, Cards, Message } from "@brainy/ui";
import type { ReactNode } from "react";
import type { Shown, Stage, Summary as State } from "../logic";
import { Drawing } from "./drawing";

const Triangle = ({ of }: { of: Shown }) => (
  <Drawing shape={of.shape} stand={of.stand} index={of.index} corner bare />
);
const Figure = ({ of }: { of: Shown }) => (
  <figure>
    <Triangle of={of} />
    <figcaption>{of.text}</figcaption>
  </figure>
);

export function Summary({
  summary: s,
  onNext,
  children,
}: {
  summary: State;
  onNext(to: Stage): void;
  /** Where else one can go now. */
  children?: ReactNode;
}) {
  const look = (to: Stage) => (s.next === to ? undefined : "quiet");
  return (
    <Message
      name="סיכום"
      title={s.title}
      text={s.text}
      actions={
        <>
          <Button look={look("practice")} onClick={() => onNext("practice")}>
            עוד אימון
          </Button>
          <Button look={look("test")} onClick={() => onNext("test")}>
            {s.test ? "מבחן חדש" : "למבחן"}
          </Button>
          {children}
        </>
      }
    >
      {s.test && (
        <Cards ordered>
          {[...s.answers.entries()].map(([i, a]) => (
            <Card key={i} right={a.right}>
              <strong>{a.question}</strong>
              <span className="gt-verdict">{a.right ? "✓ נכון" : "לא הפעם"}</span>
              <div className="gt-pair">
                {a.chosen && <Figure of={a.chosen} />}
                <Figure of={a.answer} />
              </div>
            </Card>
          ))}
        </Cards>
      )}
      {s.mixed.length > 0 && (
        <>
          <h3>ככה מבדילים ביניהם</h3>
          <Cards>
            {s.mixed.map((m) => (
              <Card key={m.title}>
                <strong>{m.title}</strong>
                <Triangle of={m} />
                <span>{m.text}</span>
              </Card>
            ))}
          </Cards>
        </>
      )}
    </Message>
  );
}
