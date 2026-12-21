import { Martian_Mono, Roboto_Flex } from "next/font/google";

/** Display and body: Roboto Flex, variable (wdth, opsz, wght). Free, covers latin-ext (Turkish). */
export const flexFont = Roboto_Flex({
  subsets: ["latin", "latin-ext"],
  axes: ["wdth", "opsz"],
  variable: "--font-flex",
  display: "swap",
});

/** Line codes and small labels. */
export const martianFont = Martian_Mono({
  subsets: ["latin", "latin-ext"],
  weight: ["400", "500", "700"],
  variable: "--font-martian",
  display: "swap",
});
