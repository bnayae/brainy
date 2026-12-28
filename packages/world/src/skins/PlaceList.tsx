import type { WorldProps } from "../index";
import "./place-list.css";

/**
 * A flat stand-in until the 3D world is specified (specs/2026-12-28-1534-world-navigation.md).
 * It stays afterwards as the way in for weak devices and screen readers.
 */
export function PlaceList({ places, onEnter, look }: WorldProps & { look: "day" | "night" }) {
  return (
    <ul className="w-places" data-look={look}>
      {places.map((p) => (
        <li key={p.gameId}>
          <button type="button" onClick={() => onEnter(p.gameId)}>
            <strong>{p.title}</strong>
            <span>{p.summary}</span>
          </button>
        </li>
      ))}
    </ul>
  );
}
