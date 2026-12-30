import type { WorldProps } from "../index";
import { PlaceList } from "./PlaceList";

export default function Skin(props: WorldProps) {
  return <PlaceList {...props} look="sketch" />;
}
