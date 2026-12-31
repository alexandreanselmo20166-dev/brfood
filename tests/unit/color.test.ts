import { describe, expect, it } from "vitest";
import { contrast, hexToHsv, hsvToHex } from "../../app/lib/color";

describe("cores", () => {
  it("vai e volta entre a paleta e o código sem mudar a cor", () => {
    for (const hex of ["#1b3fb5", "#8a2b12", "#ffffff", "#000000", "#b3123f", "#ffc21a", "#7f7f7f"]) expect(hsvToHex(hexToHsv(hex))).toBe(hex);
  });
  it("mede o contraste", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21);
    expect(contrast("#ffffff", "#ffc21a")).toBeLessThan(4.5);
  });
});
