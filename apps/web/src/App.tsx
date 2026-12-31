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
import { placeById, places } from "@brainy/world/town/places";
import { type ComponentType, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
import { gameById, games, home, inGames, shut } from "./games";
import { Lobby } from "./Lobby";
import { bestOf, saveResult } from "./results";
import type { LiveRoom } from "./rooms";
import { characterTopic, lookTopic, placeTopic, tipsTopic } from "./topics";
import { findVoice } from "./voice";
import type { Here } from "./WorldMap";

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
const Town = lazy(() => import("./Town"));
const WorldMap = lazy(() => import("./WorldMap"));

export function App() {
  // Looked for once: with it the menu has a microphone, which asks for permission only when it is pressed.
  const [voice, setVoice] = useState<Voice>();
  useEffect(() => {
    void findVoice(window as unknown as Parameters<typeof findVoice>[0], !!import.meta.env.VITE_VOICE).then(
      (found) => setVoice(found),
    );
  }, []);
  return (
    <VoiceContext value={voice}>
      <Screens />
    </VoiceContext>
  );
}

function Screens() {
  const [[screen, id], go] = useRoute();
  const [skinId, setSkinId] = useState(() => localStorage.getItem("brainy.skin"));
  const skin = skinById(skinId);
  useEffect(() => {
    const root = document.documentElement;
    root.dataset.look = skin.id;
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
  }, [skin]);
  // Where the player was before, for the gate to come out of, and where each place and game was entered from.
  const been = useRef<{ now?: string; before?: string; place?: string; origin: Record<string, string> }>({
    origin: {},
  });
  const [mapOpen, setMap] = useState<{ from: "near" | "wide"; here?: Here } | null>(null);
  // Who plays. Kept on this device, and it may change in the middle of a game, also from another window.
  const [character, setCharacter] = useState(() => characterById(localStorage.getItem(WHO)));
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === WHO && setCharacter(characterById(e.newValue));
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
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
  // What holds for the whole app is chosen in the menu of any place and any game.
  const toGame = (g: GameDefinition) => () => go(`game/${g.id}`);
  const topics = (here: string) => [
    placeTopic(here, [
      ...places.map((p) => ({ ...p, go: () => go(`place/${p.id}`) })),
      ...games.map((g) => ({ ...g, go: toGame(g) })),
    ]),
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
  const enter = (to: string) => go(inGames[to] ? `game/${inGames[to]}` : `place/${to}`);
  const map = (now: string) =>
    mapOpen && (
      <Suspense>
        <WorldMap
          at={now}
          {...mapOpen}
          face={character.face}
          shut={shut}
          go={enter}
          onClose={() => setMap(null)}
        />
      </Suspense>
    );
  const at = (now: string, place = been.current.place) => {
    const { now: before, origin } = been.current;
    if (before === now) return been.current;
    // Whoever goes back to where they came from hasn't come from anywhere new.
    if (before && origin[before] !== now) origin[now] = before;
    been.current = { now, before, place, origin };
    return been.current;
  };
  const game = screen === "game" && id ? gameById(id) : undefined;
  // A place of the world to walk in. The app opens in the square, and so does an address of something that isn't there.
  // Its gates lead to the other places and to the games.
  if (!game) {
    const here = screen === "place" && placeById(id) ? (id as string) : home;
    return (
      <MenuPageContext value={about}>
        <Suspense fallback={<Loading />}>
          {map(here)}
          <Town
            key={here}
            id={here}
            from={at(here, here).before}
            topics={topics(here)}
            tips={tips}
            character={character.id}
            go={enter}
            paused={!!mapOpen}
            shut={shut}
            onMap={setMap}
            onBack={here === home ? undefined : () => go(`place/${home}`)}
          />
        </Suspense>
      </MenuPageContext>
    );
  }
  const { before, place, origin } = at(game.id);
  // The way out of a game is to where one came in from, or else to the street that it is in.
  const out = origin[game.id] ?? (Object.values(inGames).includes(game.id) ? "geometry" : home);
  const came = placeById(place);
  const ways: Way[] = games
    .filter((g) => g !== game)
    .map((g) => ({ id: g.id, title: g.title, summary: g.summary, go: toGame(g) }));
  // The place one came from is a way out too, so a game with its own gate back leads there.
  if (came)
    ways.push({ id: came.id, title: came.title, summary: came.summary, go: () => go(`place/${came.id}`) });
  return (
    <MenuPageContext value={about}>
      {map(Object.entries(inGames).find(([, g]) => g === game.id)?.[0] ?? "geometry")}
      <GameScreen
        key={game.id}
        game={game}
        onMap={() => setMap({ from: "near" })}
        look={skin.id}
        character={character.id}
        topics={topics(game.id)}
        tips={tips}
        from={before}
        ways={ways}
        onBack={() => go(`${gameById(out) ? "game" : "place"}/${out}`)}
      />
    </MenuPageContext>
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
  onMap,
  onBack,
}: {
  game: GameDefinition;
  look: string;
  topics: MenuTopic[];
  character: string;
  tips: boolean;
  ways: Way[];
  from?: string;
  onMap: () => void;
  onBack: () => void;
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
          onMap={onMap}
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
