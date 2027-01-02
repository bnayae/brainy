import { sentence } from "@brainy/language";
import { Formula } from "@brainy/world/formula";
import { SCALE } from "@brainy/world/potions";
import type { CSSProperties } from "react";
import type { Potion } from "../logic";
import { CALLED, type Point } from "./words";

const way = (o: Record<string, number | string>) => o as CSSProperties;
const many = (n: number) => Array.from({ length: n }, (_, i) => i);
/** Small moving pictures of what is too small to see. They stand still for whoever asked for less motion. */
const pictures: Record<Exclude<Point["shows"], "names">, () => React.JSX.Element> = {
  // Cold and warm: the same ones, slow and fast, and a spark where two meet.
  meets: () => (
    <>
      {[0, 1].map((side) => (
        <g key={side} transform={`translate(${side * 112 + 8} 8)`} data-side={side ? "warm" : "cold"}>
          <rect className="po-box" width="96" height="74" rx="14" />
          {many(6).map((i) => (
            <circle
              key={i}
              className="po-goes"
              data-of={i % 2 ? "b" : "a"}
              r="5.500"
              cx={16 + ((i * 37) % 66)}
              cy={16 + ((i * 23) % 44)}
              style={way({ "--i": i, "--s": side ? "0.9s" : "3.4s" })}
            />
          ))}
          {many(side ? 4 : 1).map((i) => (
            <path
              key={i}
              className="po-spark"
              d="M0-9 2-2 9 0 2 2 0 9-2 2-9 0-2-2z"
              transform={`translate(${24 + ((i * 29) % 56)} ${22 + ((i * 31) % 38)})`}
              style={way({ "--i": i })}
            />
          ))}
        </g>
      ))}
    </>
  ),
  same: () => (
    <>
      <path className="po-area" d="M14 74V14h26v60z" />
      <path className="po-area" d="M92 74V56h112v18z" />
      <path className="po-line" d="M8 76h42M86 76h124" />
    </>
  ),
  cool: () => (
    <>
      <path
        className="po-flame"
        d="M52 14c5 15 22 22 22 42a22 22 0 0 1-44 0c0-10 7-16 11-22 2 6 4 8 8 10 1-10-3-18 3-30z"
      />
      <path className="po-heat" d="M84 26c5 5-5 9 0 14s-5 9 0 14M96 26c5 5-5 9 0 14s-5 9 0 14" />
      <rect className="po-stick" x="140" y="12" width="20" height="66" rx="10" />
      <path className="po-line" d="M128 24l-8-5M128 45h-10M128 66l-8 5M172 24l8-5M172 45h10M172 66l8 5" />
    </>
  ),
  waits: () => (
    <>
      <rect className="po-box" x="8" y="8" width="204" height="74" rx="14" />
      {many(22).map((i) => (
        <circle
          key={i}
          className="po-goes"
          data-of="a"
          r="5.500"
          cx={22 + ((i * 47) % 178)}
          cy={20 + ((i * 29) % 52)}
          style={way({ "--i": i, "--s": "2.6s" })}
        />
      ))}
    </>
  ),
  grows: () => (
    <>
      {many(35).map((i) => {
        const [x, y] = [(i % 7) - 3, Math.floor(i / 7) - 2];
        return (
          <rect
            key={i}
            className="po-joins"
            x={102 + x * 17}
            y={38 + y * 17}
            width="14"
            height="14"
            rx="3"
            style={way({ "--i": Math.hypot(x, y) })}
          />
        );
      })}
    </>
  ),
  orders: () => (
    <>
      <rect className="po-box" x="8" y="8" width="92" height="74" rx="14" />
      {many(9).map((i) => (
        <circle
          key={i}
          className="po-goes"
          data-of="a"
          r="5.500"
          cx={22 + ((i * 41) % 66)}
          cy={20 + ((i * 23) % 50)}
          style={way({ "--i": i, "--s": "1.8s" })}
        />
      ))}
      {many(12).map((i) => (
        <circle key={i} className="po-sits" r="7" cx={134 + (i % 4) * 20} cy={24 + Math.floor(i / 4) * 20} />
      ))}
      <path className="po-line" d="M106 45h12M114 40l5 5-5 5" />
    </>
  ),
  pairs: () => (
    <>
      <g className="po-from" style={way({ "--x": "44px" })}>
        <circle className="po-h" r="14" cx="40" cy="45" />
        <text x="40" y="51">
          H
        </text>
      </g>
      <g className="po-from" style={way({ "--x": "-44px" })}>
        <circle className="po-oh" r="18" cx="180" cy="45" />
        <text x="180" y="51">
          OH
        </text>
      </g>
      <g className="po-becomes">
        <circle className="po-water" r="25" cx="110" cy="45" />
        <text x="110" y="51">
          H₂O
        </text>
      </g>
    </>
  ),
  scale: () => (
    <>
      {SCALE.slice(1).map((c, i) => (
        <rect
          key={c}
          x={6 + i * 14.9}
          y={i === 6 ? 22 : 30}
          width="13.500"
          height={i === 6 ? 40 : 30}
          rx="4"
          fill={c}
        />
      ))}
      <text x="12" y="82">
        1
      </text>
      <text x="102" y="82">
        7
      </text>
      <text x="202" y="82">
        14
      </text>
    </>
  ),
  ten: () => (
    <>
      <circle className="po-few" r="15" cx="44" cy="45" />
      {many(3).map((i) => (
        <circle key={i} className="po-h" r="3.500" cx={38 + i * 6} cy={42 + (i % 2) * 7} />
      ))}
      <path className="po-line" d="M76 45h22M92 39l6 6-6 6" />
      <circle className="po-few" r="38" cx="156" cy="45" />
      {many(3).map((i) => (
        <circle key={i} className="po-h" r="3.500" cx={134 + i * 21} cy={30 + ((i * 17) % 32)} />
      ))}
    </>
  ),
};

/** What a point at the side opens. Meanwhile everything else waits. */
export const Look = ({ point, potion }: { point: Point; potion: Potion }) => (
  <section className="b-panel b-over po-look" aria-label={point.title}>
    {point.shows === "names" ? (
      <h2>{point.title}</h2>
    ) : (
      <svg viewBox="0 0 220 90" aria-hidden="true">
        {pictures[point.shows]()}
      </svg>
    )}
    {point.shows === "names" ? (
      <ul className="po-names">
        {CALLED[potion].map(([of, name, does]) => (
          <li key={of}>
            <b>
              <Formula of={of} />
            </b>
            <span>{sentence(name)}</span>
            <small>{sentence(does)}</small>
          </li>
        ))}
      </ul>
    ) : (
      <h2>{point.title}</h2>
    )}
    <p>{point.text}</p>
  </section>
);
