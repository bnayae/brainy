import {
  type ContentPack,
  type Finds,
  type GameDefinition,
  type GameProps,
  type GameResult,
  type Link,
  type MenuTopic,
  type Midway,
  scoreOf,
  type Way,
} from "@brainy/game-sdk";
import { Button, Frame, Loading, type MenuPage, MenuPageContext, type Voice, VoiceContext } from "@brainy/ui";
import { ahead } from "@brainy/world/ahead";
import { characterById, characters } from "@brainy/world/characters/list";
import { bringQuietly } from "@brainy/world/later";
import { inside, placeById, places } from "@brainy/world/town/places";
import { type ComponentType, lazy, Suspense, useEffect, useMemo, useRef, useState } from "react";
import { Account } from "./Account";
import { About } from "./about/About";
import { he } from "./about/words";
import { backend } from "./backend";
import { useCards } from "./cards";
import { gameById, games, gateTo, home, inGames, partOf, shut } from "./games";
import { keeper } from "./keep";
import { keep, kept, waiting } from "./kept";
import { Lobby } from "./Lobby";
import { usePart } from "./part";
import { bestOf, saveResult } from "./results";
import type { LiveRoom } from "./rooms";
import { useSkin } from "./skin";
import { characterTopic, lookTopic, onItsWay, placeTopic, tipsTopic } from "./topics";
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
  const [skin, setSkin, coming] = useSkin();
  // What the install of the Android app doesn't hold, and everyone gets.
  const far = usePart("places");
  useEffect(() => void bringQuietly(["music"]), []);
  /** A place that isn't on this device yet. Its gate waits closed. */
  const closed = (to: string) => !!(placeById(to)?.part ?? partOf[inGames[to] ?? to]) && !far.here;
  // An address of such a place leads to the square, and nobody is moved from there when it comes.
  const early = (screen === "place" || screen === "game") && !!id && far.here === false && closed(id);
  useEffect(() => {
    if (early) location.replace("#/");
  }, [early]);
  useEffect(() => {
    if (!skin) return;
    const root = document.documentElement;
    root.dataset.look = skin.id;
    const paper = getComputedStyle(root).getPropertyValue("--paper").trim();
    document.querySelector('meta[name="theme-color"]')?.setAttribute("content", paper);
  }, [skin]);
  // Where the player was before, for the gate to come out of, and where each place and game was entered from.
  const been = useRef<{ now?: string; before?: string; place?: string; origin: Record<string, string> }>({
    origin: {},
  });
  const [mapOpen, setMap] = useState<{ from: "near" | "wide"; here?: Here; mid?: Midway } | null>(null);
  // Who plays. Kept on this device, and it may change in the middle of a game, also from another window.
  const [character, setCharacter] = useState(() => characterById(localStorage.getItem(WHO)));
  useEffect(() => {
    const on = (e: StorageEvent) => e.key === WHO && setCharacter(characterById(e.newValue));
    addEventListener("storage", on);
    return () => removeEventListener("storage", on);
  }, []);
  const [tips, setTips] = useState(() => localStorage.getItem("brainy.tips") === "on");
  if (!skin || far.here === undefined) return <Loading />;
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
      ...places.map((p) =>
        closed(p.id) ? { ...p, summary: onItsWay(far) } : { ...p, go: () => go(`place/${p.id}`) },
      ),
      ...games.map((g) => (closed(g.id) ? { ...g, summary: onItsWay(far) } : { ...g, go: toGame(g) })),
    ]),
    ...characterTopic(characters, character, (id) => {
      localStorage.setItem(WHO, id);
      setCharacter(characterById(id));
    }),
    lookTopic(skin, setSkin, coming),
    tipsTopic(tips, (on) => {
      localStorage.setItem("brainy.tips", on ? "on" : "off");
      setTips(on);
    }),
  ];
  const enter = (to: string) => !closed(to) && go(inGames[to] ? `game/${inGames[to]}` : `place/${to}`);
  const there = (to: string) => !!placeById(to) && !closed(to) && !shut.includes(to);
  const map = (now: string) =>
    mapOpen && (
      <Suspense>
        <WorldMap
          at={now}
          {...mapOpen}
          face={character.face}
          shut={shut}
          waits={Object.keys(inGames).filter((to) => waiting(inGames[to] as string))}
          closed={closed}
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
    const here = screen === "place" && id && placeById(id) && !closed(id) ? id : home;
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
            closed={closed}
            coming={far}
            files={async (to) => (await gameById(inGames[to] ?? "")?.load())?.files?.(skin.id) ?? []}
            onMap={setMap}
          />
        </Suspense>
      </MenuPageContext>
    );
  }
  const { before, place, origin } = at(game.id);
  // The way out of a game is to where one came in from, or else to the street that it is in.
  const out = origin[game.id] ?? inside[gateTo(game.id) ?? ""] ?? home;
  const came = placeById(place);
  const ways: Way[] = games
    .filter((g) => g !== game)
    .map((g) => ({ id: g.id, title: g.title, summary: g.summary, go: toGame(g) }));
  // The place one came from is a way out too, so a game with its own gate back leads there.
  if (came)
    ways.push({ id: came.id, title: came.title, summary: came.summary, go: () => go(`place/${came.id}`) });
  return (
    <MenuPageContext value={about}>
      {map(gateTo(game.id) ?? "geometry")}
      <GameScreen
        key={game.id}
        game={game}
        onMap={(mid) => setMap({ from: "near", mid })}
        covered={!!mapOpen}
        look={skin.id}
        character={character.id}
        topics={topics(game.id)}
        tips={tips}
        from={before}
        ways={ways}
        there={there}
        linkAfter={async (moment) => {
          // The web between the subjects grows, so it isn't in the first load.
          const { linkAfter } = await import("./links");
          const link = linkAfter(game.id, moment, there);
          return (
            link && {
              ...link,
              go: () => {
                // The map marks where one left, and leads back to the same point.
                keep(game.id, { left: true });
                go(`place/${link.to}`);
              },
            }
          );
        }}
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
  linkAfter,
  there,
  onMap,
  covered,
  onBack,
}: {
  game: GameDefinition;
  look: string;
  topics: MenuTopic[];
  character: string;
  tips: boolean;
  ways: Way[];
  from?: string;
  /** What a moment of the game leads to in another subject. */
  linkAfter(moment: string): Promise<Link | undefined>;
  /** Whether a place can be gone to now. */
  there(place: string): boolean;
  onMap: (mid?: Midway) => void;
  covered: boolean;
  onBack: () => void;
}) {
  // A game with its own screen and one pack has nothing to choose before it.
  const only = game.ownScreen && game.packs.length === 1 ? game.packs[0] : undefined;
  const [pack, setPack] = useState<ContentPack<unknown> | null>(only ?? null);
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [result, setResult] = useState<GameResult | null>(null);
  const [round, setRound] = useState(0);
  const [link, setLink] = useState<Link>();
  const memory = useMemo(() => keeper(game.id), [game]);
  const cards = useCards();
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
  const Game = useMemo(() => lazy(game.load) as ComponentType<GameProps<unknown>>, [game]);
  useEffect(() => () => void room?.leave(), [room]);
  // The place that one is likely to go to comes quietly while this one is played: not the one that was just left.
  const next = (ways.find((w) => w.id !== from) ?? ways[0])?.id;
  useEffect(() => {
    const load = next && gameById(next)?.load;
    if (load) void ahead(async () => (await load()).files?.(look) ?? []);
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
          keep={memory}
          cards={cards}
          finds={finds}
          onMoment={(moment) => {
            bag.current?.effort(moment);
            linkAfter(moment).then(setLink, () => setLink(undefined));
          }}
          link={link}
          onMap={onMap}
          covered={covered}
          saved={before}
          onSave={(value) => keep(game.id, value)}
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
