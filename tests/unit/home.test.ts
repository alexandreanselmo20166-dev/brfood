import { describe, expect, it } from "vitest";
import { STORES, filterStores } from "../../app/lib/demo-stores";
import { themeFromCookie } from "../../app/lib/theme";

describe("filterStores", () => {
  it("ignora acento e maiúscula", () => {
    expect(filterStores(STORES, "ACAI", "").map((s) => s.name)).toEqual(["Açaí Amostra"]);
  });
  it("combina busca e categoria", () => {
    expect(filterStores(STORES, "forno", "Lanches")).toEqual([]);
  });
});

describe("themeFromCookie", () => {
  it("aceita só light e dark", () => {
    expect(themeFromCookie("a=1; tema=dark")).toBe("dark");
    expect(themeFromCookie("tema=<script>")).toBeUndefined();
    expect(themeFromCookie(null)).toBeUndefined();
  });
});
