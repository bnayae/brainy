import { Button, Frame, Stick } from "@brainy/ui";
import { skins } from "@brainy/world";
import {
  GOOD_SMOOTH,
  has3D,
  type Level,
  qualities,
  type Reading,
  read,
  rooftops,
  Sound,
  Street,
  savedLevel,
  saveLevel,
} from "@brainy/world/street";
import { useEffect, useRef, useState } from "react";
import "./street-check.css";

const looks = Object.fromEntries(skins.map((s) => [s.id, s.title]));
const names = Object.keys(looks);
/** Seconds for each level, and for running freely. `#/street-check/2` runs everything in 2 seconds, for the tests. */
const quick = Number(location.hash.split("/")[2]) || 0;
const EACH = quick || 60;
const FREE = quick || 240;

interface Line extends Reading {
  look: string;
  level: Level;
  free: boolean;
  pixels: number;
  load: number;
}

/**
 * Measures how fast the street runs on this very phone (specs/2026-12-29-1806-geometry-triangles.md).
 * Nothing is sent: the owner copies the result. To be taken off the home screen before children come.
 */
export default function StreetCheck({ onBack }: { onBack(): void }) {
  const [mode, setMode] = useState<{ look: string; free: boolean } | null>(null);
  const [lines, setLines] = useState<Line[]>([]);
  const [chip, setChip] = useState("");
  const [copied, setCopied] = useState(false);
  if (mode)
    return (
      <Run
        key={`${mode.look} ${mode.free}`}
        {...mode}
        onBack={() => setMode(null)}
        onDone={(more, graphics) => {
          setLines((l) => [...l.filter((x) => x.look !== mode.look || x.free !== mode.free), ...more]);
          setChip(graphics);
          setCopied(false);
          setMode(null);
        }}
      />
    );
  const text = [
    "Byebored, בדיקת מהירות",
    ...lines.map((l) =>
      [
        `${looks[l.look]}, ${l.free ? "ריצה חופשית" : "לבד"}, ${qualities[l.level].title}`,
        `${l.fps} תמונות בשנייה`,
        `חלק ${l.smooth}%`,
        `איטי ${l.slow}%`,
        `הכי ארוך ${l.worst}ms`,
        `פיקסלים ${l.pixels}`,
        `פתיחה ${l.load} שניות`,
      ].join(" | "),
    ),
    `מסך ${innerWidth}x${innerHeight} x${devicePixelRatio}`,
    chip,
    navigator.userAgent,
  ].join("\n");
  const best = (look: string) =>
    lines
      .filter((l) => l.look === look && !l.free && l.smooth >= GOOD_SMOOTH)
      .sort((a, b) => b.level - a.level)[0];
  return (
    <Frame title="בדיקת מהירות" onBack={onBack}>
      {!has3D() && <p>המכשיר הזה לא מציג תלת-ממד, אז אין מה למדוד.</p>}
      <p>מחזיקים את הטלפון לרוחב, בלי חיסכון בסוללה. כל בדיקה רצה לבד שלוש דקות. שום דבר לא נשלח.</p>
      <div className="b-row">
        {names.map((look) => (
          <Button key={look} onClick={() => setMode({ look, free: false })}>
            בדיקה: {looks[look]}
          </Button>
        ))}
        {names.map((look) => (
          <Button key={look} look="quiet" onClick={() => setMode({ look, free: true })}>
            ריצה חופשית: {looks[look]}
          </Button>
        ))}
      </div>
      {lines.length > 0 && (
        <>
          <h2>התוצאה</h2>
          {names
            .filter((look) => lines.some((l) => l.look === look && !l.free))
            .map((look) => (
              <p key={look}>
                {looks[look]}:{" "}
                {best(look) ? `חלק ברמה ${qualities[(best(look) as Line).level].title}` : "עוד לא חלק מספיק"}
              </p>
            ))}
          <textarea
            className="sc-text"
            aria-label="התוצאה להעתקה"
            readOnly
            rows={lines.length + 6}
            value={text}
          />
          <Button
            onClick={async () => {
              const box = document.querySelector<HTMLTextAreaElement>(".sc-text");
              box?.select();
              try {
                await navigator.clipboard.writeText(text);
              } catch {
                document.execCommand("copy");
              }
              setCopied(true);
            }}
          >
            {copied ? "הועתק" : "להעתיק את התוצאה"}
          </Button>
        </>
      )}
    </Frame>
  );
}

const pause = (seconds: number) => new Promise((done) => setTimeout(done, seconds * 1000));

function Run({
  look,
  free,
  onBack,
  onDone,
}: {
  look: string;
  free: boolean;
  onBack(): void;
  onDone(lines: Line[], graphics: string): void;
}) {
  const canvas = useRef<HTMLDivElement>(null);
  const [now, setNow] = useState("בונים את הרחוב…");
  const running = useRef<Street>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    let gone = false;
    const c = document.createElement("canvas");
    canvas.current?.append(c);
    const sound = new Sound();
    const before = savedLevel();
    const from = performance.now();
    let street: Street;
    const go = async () => {
      street = new Street(c, {
        scenery: rooftops,
        look,
        calm: false,
        sound,
        adapt: free,
        level: free ? before : 0,
      });
      await street.load();
      if (!gone) running.current = street;
      const load = Math.round((performance.now() - from) / 100) / 10;
      const lines: Line[] = [];
      const measure = async (level: Level, seconds: number) => {
        street.meter.reset();
        for (let left = seconds; left > 0 && !gone; left -= 1) {
          const last = street.meter.times.slice(-60);
          setNow(
            `${qualities[street.level].title} | ${Math.round(read(last).fps)} תמונות בשנייה | עוד ${left} שניות`,
          );
          if (!free) act(street, seconds - left);
          await pause(1);
        }
        lines.push({
          look,
          level: free ? street.level : level,
          free,
          load,
          pixels: Math.round(street.pixels * 100) / 100,
          ...read(street.meter.times),
        });
      };
      if (free) {
        void street.goToSpot("free");
        street.setAdapt(false);
        await measure(before, FREE);
      } else
        for (const level of [0, 1, 2] as const) {
          if (gone) return;
          await street.setLevel(level);
          await pause(quick ? 0.2 : 2);
          await measure(level, EACH);
        }
      if (gone) return;
      const good = lines
        .filter((l) => !l.free && l.smooth >= GOOD_SMOOTH)
        .sort((a, b) => b.level - a.level)[0];
      if (!free) saveLevel(good?.level ?? 0);
      done.current(lines, street.graphics);
    };
    go().catch((e) => !gone && setNow(`הרחוב לא נפתח: ${e instanceof Error ? e.message : e}`));

    const keys: Record<string, [number, number]> = {
      ArrowRight: [1, 0],
      ArrowLeft: [-1, 0],
      ArrowUp: [0, 1],
      ArrowDown: [0, -1],
    };
    const key = (e: KeyboardEvent) => {
      const k = keys[e.code];
      if (free && k) {
        const on = e.type === "keydown";
        street?.setStick(on ? k[0] : 0, on ? k[1] : 0);
      }
    };
    addEventListener("keydown", key);
    addEventListener("keyup", key);
    return () => {
      gone = true;
      running.current = null;
      removeEventListener("keydown", key);
      removeEventListener("keyup", key);
      street?.dispose();
      sound.close();
      c.remove();
    };
  }, [look, free]);
  return (
    <Frame title="בדיקת מהירות" full onBack={onBack}>
      <div className="sc-run" ref={canvas} data-look={look} />
      <p className="b-panel sc-now" role="status">
        {now}
      </p>
      {free && <Stick onMove={(x, y) => running.current?.setStick(x, y)} />}
    </Frame>
  );
}

/** What a player does, again and again: runs along the street, and throws. */
function act(street: Street, second: number) {
  const s = second % 12;
  if (s === 0) void street.goToSpot(second % 24 ? "roof" : "statue");
  if (s === 4) street.setStick(-0.9, 0.2);
  if (s === 6) street.setStick(0.8, -0.3);
  if (s === 8) {
    street.setStick(0, 0);
    street.cheer();
  }
}
