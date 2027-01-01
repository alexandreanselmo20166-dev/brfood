import { describe, expect, it } from "vitest";
import { PLANS, contactLink, monthly, savings } from "../../app/lib/plans";

describe("planos", () => {
  it("valor por mês e economia batem com os preços", () => {
    expect(PLANS.map(monthly)).toEqual([5990, 4998, 4166]);
    expect(PLANS.map(savings)).toEqual([0, 5950, 21890]);
  });
  it("o link do WhatsApp leva o plano escolhido", () => {
    expect(contactLink("Mensal", "5511999990000")).toContain("wa.me/5511999990000?text=Ol%C3%A1!%20Quero%20contratar%20o%20plano%20Mensal");
  });
});
