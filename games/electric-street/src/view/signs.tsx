/** What is drawn in the guide, on the map and on the button. Lines of a picture that is 24 by 24. */
export const lines = {
  ring: "M5 9V5h5M14 5h5v14H5v-5M3 9h4M2 14h6M12 2.500a2.500 2.500 0 1 0 .01 0",
  gap: "M5 9V5h14v4M19 15v4H5v-5M3 9h4M2 14h6M16.500 10.500l5 3M21.500 10.500l-5 3",
  switch: "M3 17h4M17 17h4M7 17l9-8.500M7 15.700a1.300 1.300 0 1 0 .01 0M17 15.700a1.300 1.300 0 1 0 .01 0",
  safe: "M12 2.500 20 6v6c0 4.500-3.200 7.800-8 9.500C7.200 19.800 4 16.500 4 12V6zM12.800 7l-3 5.500h4.400l-3 5",
  // A hand, for what one does with the hands.
  hand: "M8 12.500V6.200a1.500 1.500 0 0 1 3 0V11M11 10.500V4.500a1.500 1.500 0 0 1 3 0v6M14 10.800V6a1.500 1.500 0 0 1 3 0v8.500c0 4-2.300 6.500-5.800 6.500-2.900 0-4.400-1.300-5.700-3.700L3.700 14a1.500 1.500 0 0 1 2.600-1.500L8 15",
} as const;

export const Drawn = ({ d, className }: { d: string; className?: string }) => (
  <svg className={className} viewBox="0 0 24 24" aria-hidden="true">
    <path d={d} strokeWidth="1.700" />
  </svg>
);

const FRACTION = /(\d*[½¼¾⅓⅔]|\d+\/\d+)/;
/** A line of words. A number with a fraction stands as one writes it, also in the middle of Hebrew. */
export const Said = ({ children }: { children: string }) =>
  children.split(FRACTION).map((s, i) =>
    i % 2 ? (
      // biome-ignore lint/suspicious/noArrayIndexKey: the pieces of a line have no other name
      <bdi dir="ltr" key={i}>
        {s}
      </bdi>
    ) : (
      s
    ),
  );
