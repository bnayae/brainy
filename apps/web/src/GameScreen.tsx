import {
  type ContentPack,
  type Finds,
  type GameResult,
  type GameSign,
  type Link,
  type MenuTopic,
  type Midway,
  scoreOf,
  type Way,
} from "@brainy/game-sdk";
import { Button, Frame, Loading } from "@brainy/ui";
import { ahead } from "@brainy/world/ahead";
import { lazy, Suspense, use, useEffect, useMemo, useRef, useState } from "react";
import { backend } from "./backend";
import { forAllOf, heldCards, useCards } from "./cards";
import { filesOf, gameById, opening } from "./games";
import { carrier, keeper } from "./keep";
import { keep, kept } from "./kept";
import { Lobby } from "./Lobby";
import { bestOf, saveResult } from "./results";
import type { LiveRoom } from "./rooms";

const Came = lazy(() => import("./Came"));
/** How long one sees how a game ended before its card comes, in milliseconds. */
const SEES = 4500;

/** A game while it is played. It isn't in the first load: the app opens in the square. */
export default function GameScreen({
  sign,
  look,
  topics,
  character,
  tips,
  ways,
  from,
  visit,
  linkAfter,
  there,
  onMap,
  covered,
  onBack,
}: {
  sign: GameSign;
  look: string;
  topics: MenuTopic[];
  character: string;
  tips: boolean;
  ways: Way[];
  from?: string;
  /** The round that one came for. */
  visit?: string;
  /** What a moment of the game leads to in another subject. */
  linkAfter(moment: string): Promise<Link | undefined>;
  /** Whether a place can be gone to now. */
  there(place: string): boolean;
  onMap: (mid?: Midway) => void;
  covered: boolean;
  onBack: () => void;
}) {
  const { game, Game } = use(opening(sign));
  // A game with its own screen and one pack has nothing to choose before it.
  const only = game.ownScreen && game.packs.length === 1 ? game.packs[0] : undefined;
  const [pack, setPack] = useState<ContentPack<unknown> | null>(only ?? null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [round, setRound] = useState(0);
  const [link, setLink] = useState<Link>();
  const memory = useMemo(() => keeper(game.id), [game]);
  const [carries] = useState(carrier);
  const cards = useCards();
  // The card of the whole game, once. It waits until one saw how it ended.
  const [came, setCame] = useState<string>();
  const [late, setLate] = useState(false);
  useEffect(() => {
    if (!late) return;
    const wait = setTimeout(() => setCame(forAllOf[game.id]), SEES);
    return () => clearTimeout(wait);
  }, [late, game]);
  // What is found while one plays. It isn't in the first load, and most games have nothing to find yet.
  const [finds, setFinds] = useState<Finds>();
  const bag = useRef<{ effort(name: string): void }>(undefined);
  const canGo = useRef(there);
  canGo.current = there;
  useEffect(() => {
    let here = true;
    import("./bag").then(
      (m) => {
        if (here) bag.current = m.openBag(game.id, (to) => canGo.current(to), setFinds);
      },
      () => {},
    );
    return () => {
      here = false;
    };
  }, [game]);
  // Read once: what the game keeps from here on is its own.
  const [before] = useState(() => kept(game.id));
  useEffect(() => () => void room?.leave(), [room]);
  // The place that one is likely to go to comes quietly while this one is played: not the one that was just left.
  const next = (ways.find((w) => w.id !== from) ?? ways[0])?.id;
  useEffect(() => {
    if (next && gameById(next)) void ahead(() => filesOf(next, look));
  }, [next, look]);

  if (!pack)
    return (
      <Frame title={game.title} onBack={onBack}>
        <p>{game.summary}</p>
        <h2>במה משחקים?</h2>
        {game.packs.map((p) => {
          const best = bestOf(game.id, p.id);
          return (
            <div key={p.id} className="b-stack">
              <Button look="quiet" onClick={() => setPack(p)}>
                {p.title}
              </Button>
              <p className="b-note">
                תוכן: {p.credit}
                {best !== undefined && ` · השיא שלך: ${best}`}
              </p>
            </div>
          );
        })}
        {backend && game.players.max > 1 && (
          <Lobby
            game={game}
            onStart={(live) => {
              setRoom(live);
              setPack(game.packs.find((p) => p.id === live.room.pack_id) ?? null);
            }}
          />
        )}
      </Frame>
    );

  const save = (r: GameResult) => {
    saveResult(game.id, pack.id, r).catch(() => {
      // The score is kept on this device; a failed save must not spoil the end of a game.
    });
  };
  if (game.ownScreen)
    return (
      <Suspense fallback={<Loading />}>
        <Game
          content={pack}
          look={look}
          topics={topics}
          character={character}
          tips={tips}
          ways={ways}
          from={from}
          visit={visit}
          keep={memory}
          cards={cards}
          finds={finds}
          carries={carries}
          onMoment={(moment) => {
            bag.current?.effort(moment);
            linkAfter(moment).then(setLink, () => setLink(undefined));
          }}
          link={link}
          onMap={onMap}
          covered={covered || !!came}
          saved={before}
          onSave={(value) => keep(game.id, value)}
          onFinish={(r) => {
            save(r);
            const card = forAllOf[game.id];
            if (!card || heldCards().includes(card)) return;
            // It is held from this moment, so whoever leaves now has it too.
            cards.give(card);
            setLate(true);
          }}
          onLeave={only ? onBack : () => setPack(null)}
        />
        {came && !covered && <Came id={came} onClose={() => setCame(undefined)} />}
      </Suspense>
    );

  const again = () => {
    setResult(null);
    setRoom(null);
    setPack(null);
  };
  if (result)
    return (
      <Frame title={game.title} onBack={onBack}>
        <h2 style={{ fontSize: "var(--text-xl)" }}>
          {result.correct} מתוך {result.total}
        </h2>
        <p>הציון: {scoreOf(result)}</p>
        <div className="b-row">
          {!room && (
            <Button
              onClick={() => {
                setRound(round + 1);
                setResult(null);
              }}
            >
              עוד פעם
            </Button>
          )}
          <Button look="quiet" onClick={again}>
            משחק אחר
          </Button>
        </div>
      </Frame>
    );
  return (
    <Frame title={pack.title} onBack={again}>
      <Suspense fallback={<Loading />}>
        <Game
          key={round}
          content={pack}
          room={room ?? undefined}
          look={look}
          onLeave={again}
          onFinish={(r) => {
            setResult(r);
            save(r);
          }}
        />
      </Suspense>
    </Frame>
  );
}
