import type { Spot } from "../logic";

/** What each word is, as a small drawing. A number is only written. */
const words: Record<string, string> = {
  think:
    "M9 17.500h6M10 20.500h4M12 3a6.300 6.300 0 0 0-3.600 11.500c.500.400.800 1 .800 1.600v.400h5.600v-.400c0-.600.300-1.200.800-1.600A6.300 6.300 0 0 0 12 3zM10 10.500l2 1.800 2-1.800M12 12.300v4",
  pen: "M4 20l1.200-4.600L16.600 4l3.400 3.400L8.600 18.800zM14.200 6.400l3.400 3.400M5.200 15.400l3.400 3.400",
  coat: "M9 3.500L4.500 6 3 14l2.500.500L6 11v9.500h12V11l.500 3.500L21 14l-1.500-8L15 3.500l-3 4zM12 7.500v13M9 15.500v2M15 15.500v2",
  ship: "M3 14.500h18l-2.800 5.500H6zM6 14.500v-4h12v4M9 10.500V7h6v3.500M12 7V3.500",
  sink: "M12 3v9M8.500 9l3.500 3.500L15.500 9M3 16c1.500-1.300 3-1.300 4.500 0s3 1.300 4.500 0 3-1.300 4.500 0 3 1.300 4.500 0M6 20c1.300-1 2.600-1 4 0s2.700 1 4 0 2.700-1 4 0",
  tree: "M12 21v-7M12 17l-2.500-2M12 3.500a4 4 0 0 1 3.800 2.800 3.600 3.600 0 0 1 .700 7H7.500a3.600 3.600 0 0 1 .700-7A4 4 0 0 1 12 3.500z",
  pan: "M3 12.500a6 3 0 0 0 12 0 6 3 0 0 0-12 0zM3 12.500v2c0 2 2.700 3.500 6 3.500s6-1.500 6-3.500v-2M15 12l6.500-3",
  goat: "M6.500 9C5 7.500 5 5 6.500 3.500 7 6 8.500 7 10 7.500M17.500 9C19 7.500 19 5 17.500 3.500 17 6 15.500 7 14 7.500M8 8.500h8l-1 7.500-3 2.500L9 16zM10.500 18v3l1.500-1.200L13.500 21v-3M10.300 11.500v.200M13.700 11.500v.200",
  sheep:
    "M7 15.500a3 3 0 0 1-2-5 3 3 0 0 1 3.500-4 3.500 3.500 0 0 1 6 0 3 3 0 0 1 4 3.500 3 3 0 0 1-1.500 5.500zM9 15.500v4M15.500 15.500v4M5 11.500c-1.500 0-2.500 1-2.500 2.500",
};
const written: Record<string, string> = { three: "3" };

/** What each thing one does is drawn as. Lines of a picture that is 24 by 24. */
export const lines = {
  choose: "M5 12.500l4.700 4.700L19.500 7.300",
  snail:
    "M3 18.500h13.500a3.500 3.500 0 0 0 3.500-3.500v-4.500M20 10.500l2-3M20 10.500l-2-3M6 18.300a5.600 5.600 0 1 1 9.300-4.600 3.400 3.400 0 1 1-6.800.300 1.600 1.600 0 0 1 3.200-.300",
  hear: "M4 9.500h3.500l4.500-4v13l-4.500-4H4zM15.500 9a4.200 4.200 0 0 1 0 6M18 6.500a7.800 7.800 0 0 1 0 11",
  play: "M8 5.500l10.500 6.500L8 18.500z",
  laid: "M3 15.500c3-7 7-9 11-8 3.500.900 5.500 4 6.500 8.500M3 19c3-5 7-6.500 11-5.500 3 .700 5 2.500 6.500 5.500",
  stop: "M8.500 6v12M15.500 6v12",
};
/** What is shown on a mouth, in a picture that is 40 by 40: two arcs that don't touch, which way something goes, and a hum. */
export const marks: Partial<Record<Spot | "near", string>> = {
  near: "M12 16.500c3.500 4 12.500 4 16 0M12 23.500c3.500-4 12.500-4 16 0",
  jaw: "M20 9v20M12.500 22l7.500 7.500 7.500-7.500",
  lips: "M9 20h20M22 12.500l7.500 7.500-7.500 7.500",
  throat:
    "M3 20c2.800 0 2.800-8 5.700-8s2.800 16 5.700 16 2.800-16 5.600-16 2.800 16 5.700 16 2.800-16 5.600-16 2.900 8 5.700 8",
};

export const Drawn = ({
  d,
  className = "lm-icon",
  box = 24,
}: {
  d: string;
  className?: string;
  box?: number;
}) => (
  <svg className={className} viewBox={`0 0 ${box} ${box}`} aria-hidden="true">
    <path d={d} />
  </svg>
);
/** A word as a drawing, or as it is written. */
export const Thing = ({ word }: { word: string }) =>
  words[word] ? <Drawn d={words[word]} /> : <i className="lm-icon">{written[word] ?? word}</i>;
