/** Letras de título que a loja pode escolher. O desenho de cada uma está em styles/fonts.css. */
export const FONTS = [
  ["cartaz", "Cartaz"], ["classica", "Clássica (serifa)"], ["elegante", "Elegante (serifa)"],
  ["manuscrita", "Manuscrita"], ["arredondada", "Arredondada"], ["moderna", "Moderna"],
] as const;
export type Font = (typeof FONTS)[number][0];
export const toFont = (value: unknown): Font => FONTS.find(([id]) => id === value)?.[0] ?? "cartaz";
