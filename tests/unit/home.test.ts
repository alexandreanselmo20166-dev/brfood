import { describe, expect, it } from "vitest";
import { themeFromCookie } from "../../app/lib/theme";

describe("themeFromCookie", () => {
  it("aceita só light e dark", () => {
    expect(themeFromCookie("a=1; tema=dark")).toBe("dark");
    expect(themeFromCookie("tema=<script>")).toBeUndefined();
    expect(themeFromCookie(null)).toBeUndefined();
  });
});
