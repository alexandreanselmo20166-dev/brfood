import { describe, expect, it } from "vitest";
import { PLANS, monthly, savings } from "../../app/lib/plans";

describe("planos", () => {
  it("valor por mês e economia batem com os preços", () => {
    expect(PLANS.map(monthly)).toEqual([5990, 4998, 4166]);
    expect(PLANS.map(savings)).toEqual([0, 5950, 21890]);
  });
});
