import {
  type ContentPack,
  type GameDefinition,
  type GameProps,
  type GameResult,
  type MenuTopic,
  scoreOf,
  type Way,
} from "@brainy/game-sdk";
import { Button, Frame, Loading, type MenuPage, MenuPageContext, type Voice, VoiceContext } from "@brainy/ui";
import { skinById } from "@brainy/world";
import { characterById, characters } from "@brainy/world/characters/list";
import { type ComponentType, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
import { gameById, games, start } from "./games";
import { Lobby } from "./Lobby";
import { bestOf, saveResult } from "./results";
import type { LiveRoom } from "./rooms";
import { characterTopic, lookTopic, placeTopic, tipsTopic } from "./topics";
import { findVoice } from "./voice";

const readRoute = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

/** Screens live in the address (#/game/geometry-triangles), so the phone's Back button works. */
function useRoute(): [string[], (path: string) => void] {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [route, (path) => (location.hash = `/${path}`)];
}

const WHO = "brainy.character";
/** Every menu leads here, whatever the game. */
const about: MenuPage = {
  name: he.title,
  Page: ({ inside, onInside, onBack }) => (
    <About accounts={!!backend} texts={inside} onTexts={onInside} onBack={onBack} />
  ),
};
const StreetCheck = lazy(() => import("./StreetCheck"));

export function App() {
  const [[screen, id], go] = useRoute();
  const [skinId, setSkinId] = useState(() => localStorage.getItem("brainy.skin"));
  const skin = skinById(skinId);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.look = skin.id;
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
  }, [skin]);
  // Where the player was before, for the gate to come out of.
  const been = useRef<{ now?: string; before?: string }>({});
  // Who plays. Kept on this device, and it may change in the middle of a game, also from another window.
  const [character, setCharacter] = useState(() => characterById(localStorage.getItem(WHO)));
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === WHO && setCharacter(characterById(e.newValue));
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
  }, []);
  // Looked for once: with it the menu has a microphone, which asks for permission only when it is pressed.
  const [voice, setVoice] = useState<Voice>();
  useEffect(() => {
    void findVoice(window as unknown as Parameters<typeof findVoice>[0], !!import.meta.env.VITE_VOICE).then(
      (found) => setVoice(found),
    );
  }, []);
  const [tips, setTips] = useState(() => localStorage.getItem("brainy.tips") === "on");
  if (screen === "account" && backend) return <Account onBack={() => go("")} />;
  // For the owners only: nothing in the app leads here.
  if (screen === "street-check")
    return (
      <Suspense fallback={<Loading />}>
        <StreetCheck onBack={() => go("")} />
      </Suspense>
    );
  const game = (screen === "game" && id && gameById(id)) || start;
  if (been.current.now !== game.id) been.current = { now: game.id, before: been.current.now };
  const to = (g: GameDefinition) => () => go(g === start ? "" : `game/${g.id}`);
  const ways = games
    .filter((g) => g !== game)
    .map((g) => ({ id: g.id, title: g.title, summary: g.summary, go: to(g) }));
  // What holds for every game is chosen in the menu of any of them.
  const topics = [
    placeTopic(game, ways),
    ...characterTopic(characters, character, (id) => {
      localStorage.setItem(WHO, id);
      setCharacter(characterById(id));
    }),
    lookTopic(skin, (id) => {
      localStorage.setItem("brainy.skin", id);
      setSkinId(id);
    }),
    tipsTopic(tips, (on) => {
      localStorage.setItem("brainy.tips", on ? "on" : "off");
      setTips(on);
    }),
  ];
  return (
    <VoiceContext value={voice}>
      <MenuPageContext value={about}>
        <GameScreen
          key={game.id}
          game={game}
          look={skin.id}
          topics={topics}
          character={character.id}
          tips={tips}
          from={been.current.before}
          ways={ways}
          // The app opens in this one, so there is nothing before it.
          onBack={game === start ? undefined : () => go("")}
        />
      </MenuPageContext>
    </VoiceContext>
  );
}

function GameScreen({
  game,
  look,
  topics,
  character,
  tips,
  ways,
  from,
  onBack,
}: {
  game: GameDefinition;
  look: string;
  topics: MenuTopic[];
  character: string;
  tips: boolean;
  ways: Way[];
  from?: string;
  onBack?: () => void;
}) {
  // A game with its own screen and one pack has nothing to choose before it.
  const only = game.ownScreen && game.packs.length === 1 ? game.packs[0] : undefined;
  const [pack, setPack] = useState<ContentPack<unknown> | null>(only ?? null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [round, setRound] = useState(0);
  const Game = useMemo(() => lazy(game.load) as ComponentType<GameProps<unknown>>, [game]);
  useEffect(() => () => void room?.leave(), [room]);

  if (!pack)
    return (
      <Frame title={game.title} onBack={onBack}>
        <p>{game.summary}</p>
        <h2>במה משחקים?</h2>
        {game.packs.map((p) => {
          const best = bestOf(game.id, p.id);
          return (
            <div key={p.id} className="b-stack">
              <Button onClick={() => setPack(p)}>{p.title}</Button>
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
          onFinish={save}
          onLeave={only ? onBack : () => setPack(null)}
        />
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
