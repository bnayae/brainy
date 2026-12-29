import {
  type ContentPack,
  type GameDefinition,
  type GameProps,
  type GameResult,
  type Look,
  scoreOf,
} from "@brainy/game-sdk";
import { Button, Frame } from "@brainy/ui";
import { skinById, skins, type WorldSkin } from "@brainy/world";
import { type ComponentType, lazy, Suspense, useEffect, useMemo, useState } from "react";
import { Account } from "./Account";
import { backend } from "./backend";
import { gameById, games } from "./games";
import { Lobby } from "./Lobby";
import { bestOf, saveResult } from "./results";
import type { LiveRoom } from "./rooms";

const readRoute = () => location.hash.replace(/^#\/?/, "").split("/").filter(Boolean);

/** Screens live in the address (#/game/quick-quiz), so the phone's Back button works. */
function useRoute(): [string[], (path: string) => void] {
  const [route, setRoute] = useState(readRoute);
  useEffect(() => {
    const on = () => setRoute(readRoute());
    addEventListener("hashchange", on);
    return () => removeEventListener("hashchange", on);
  }, []);
  return [route, (path) => (location.hash = `/${path}`)];
}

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
  const game = screen === "game" && id ? gameById(id) : undefined;
  if (game) return <GameScreen key={game.id} game={game} look={skin.id} onBack={() => go("")} />;
  if (screen === "account" && backend) return <Account onBack={() => go("")} />;
  if (screen === "street-check")
    return (
      <Suspense fallback={<p>טוען…</p>}>
        <StreetCheck onBack={() => go("")} />
      </Suspense>
    );
  return (
    <Home
      go={go}
      skin={skin}
      onSkin={(next) => {
        localStorage.setItem("brainy.skin", next);
        setSkinId(next);
      }}
    />
  );
}

function Home({
  go,
  skin,
  onSkin,
}: {
  go: (path: string) => void;
  skin: WorldSkin;
  onSkin: (id: string) => void;
}) {
  const Skin = useMemo(() => lazy(skin.load), [skin]);
  return (
    <Frame title="brainy">
      <Suspense fallback={<p>טוען…</p>}>
        <Skin
          places={games.map((g) => ({ gameId: g.id, title: g.title, summary: g.summary }))}
          onEnter={(gameId) => go(`game/${gameId}`)}
        />
      </Suspense>
      <fieldset className="b-row" style={{ border: 0, padding: 0, margin: 0 }}>
        <legend className="b-note">איך העולם נראה</legend>
        {skins.map((s) => (
          <Button
            key={s.id}
            look={s === skin ? undefined : "quiet"}
            aria-pressed={s === skin}
            onClick={() => onSkin(s.id)}
          >
            {s.title}
          </Button>
        ))}
      </fieldset>
      <div className="b-row">
        {backend && (
          <Button look="quiet" onClick={() => go("account")}>
            החשבון שלי
          </Button>
        )}
        <Button look="quiet" onClick={() => go("street-check")}>
          בדיקת מהירות
        </Button>
      </div>
    </Frame>
  );
}

function GameScreen({ game, look, onBack }: { game: GameDefinition; look: Look; onBack: () => void }) {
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
      <Suspense
        fallback={
          <Frame title={game.title} onBack={onBack}>
            <p>טוען…</p>
          </Frame>
        }
      >
        <Game content={pack} look={look} onFinish={save} onLeave={only ? onBack : () => setPack(null)} />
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
      <Suspense fallback={<p>טוען…</p>}>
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
