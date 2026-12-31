import type { Found } from "@brainy/game-sdk";
import { Button, Card, Cards, Message } from "@brainy/ui";
import type { GroundOf, Kind, SummaryOf } from "../logic";
import type { Place } from "./place";

export function Summary<K extends Kind, G extends GroundOf<K>>({
  place,
  summary: s,
  onPractice,
  onTest,
  ways,
  rounds,
  found,
  onEnough,
}: {
  place: Place<K, G>;
  summary: SummaryOf<K>;
  onPractice(subject: K["subject"]): void;
  onTest(subject: K["subject"]): void;
  /** The places that one can go to from here. */
  ways: { title: string; go(): void }[];
  /** Something may be found here at the end of a round. */
  rounds?: boolean;
  found: Found | null;
  /** Enough for today. */
  onEnough(): void;
}) {
  const tested = s.answers.length > 0;
  if (rounds && !tested)
    return (
      <Message
        name="סיכום"
        title={s.title}
        text={found ? toldOf(found) : s.text}
        actions={
          <>
            <Button look="quiet" onClick={() => onPractice(s.subject)}>
              עוד סיבוב
            </Button>
            <Button look="quiet" onClick={onEnough}>
              מספיק להיום
            </Button>
          </>
        }
      />
    );
  return (
    <Message
      name="סיכום"
      title={s.title}
      text={s.text}
      actions={
        <>
          <Button look={tested && !s.learned ? undefined : "quiet"} onClick={() => onPractice(s.subject)}>
            עוד אימון
          </Button>
          {place.subjects.length > 0 && (
            <Button look={tested && !s.learned ? "quiet" : undefined} onClick={() => onTest(s.subject)}>
              {tested ? "מבחן חדש" : "למבחן"}
            </Button>
          )}
          {ways.map((w) => (
            <Button key={w.title} look="quiet" onClick={w.go}>
              אל {w.title}
            </Button>
          ))}
        </>
      }
    >
      {tested && (
        <Cards ordered>
          {[...s.answers.entries()].map(([i, a]) => (
            <Card key={i} right={a.right}>
              <span className="ga-verdict">{a.right ? "✓ בול" : `נשלחו ${a.sent}, וצריך ${a.area}`}</span>
              <place.Answer item={a.item} />
              <span>{a.how}</span>
            </Card>
          ))}
        </Cards>
      )}
    </Message>
  );
}

/** What is told with it: what was done, and the first time also how it came. */
export const toldOf = (found: Found) => [found.did, found.first].filter(Boolean).join(" ");
