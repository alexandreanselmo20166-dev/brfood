import { describe, expect, it } from "vitest";
import { change, monthRange, periodRange } from "../../app/lib/report";

describe("períodos do balanço", () => {
  it("hoje e 7 dias comparam com o período anterior", () => {
    expect(periodRange("hoje", "2027-03-01")).toEqual({ current: { from: "2027-03-01", to: "2027-03-01" }, previous: { from: "2027-02-28", to: "2027-02-28" } });
    expect(periodRange("7dias", "2027-01-03").current).toEqual({ from: "2026-12-28", to: "2027-01-03" });
  });
  it("meses, inclusive virada de ano e mês curto", () => {
    expect(monthRange("2028-02").to).toBe("2028-02-29");
    expect(periodRange("mes", "2027-03-31").previous).toEqual({ from: "2027-02-01", to: "2027-02-28" });
    expect(periodRange("anterior", "2027-01-15").current).toEqual({ from: "2026-12-01", to: "2026-12-31" });
  });
  it("variação", () => {
    expect(change(112, 100)).toBe("+12%");
    expect(change(50, 100)).toBe("-50%");
    expect(change(10, 0)).toBeNull();
  });
});
