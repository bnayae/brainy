import { type Choice, lined } from "@brainy/world/town/plays";

/** The circle that leads to who is close to whom. It lies there before the rest of it is loaded. */
export const KIN_SIGN: Choice = {
  draw: lined(
    "M12 21v-5M12 16c0-4-6.500-3.500-6.500-9M12 16c0-4 6.500-3.500 6.500-9M15.700 12c-1.900-1.300-2.700-2.800-2.700-5",
    "M5.500 3.200a1.900 1.900 0 1 0 .01 0M12.800 3.200a1.900 1.900 0 1 0 .01 0M18.500 3.200a1.900 1.900 0 1 0 .01 0",
  ),
  under: "קרובים",
};
