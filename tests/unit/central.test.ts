import { describe, expect, it } from "vitest";
import { brDate, storeChip, today } from "../../app/lib/central";

describe("central", () => {
  it("situação da loja", () => {
    expect(storeChip({ status: "approved", paid_until: null }, "2027-01-10").label).toBe("No ar");
    expect(storeChip({ status: "approved", paid_until: "2027-01-10" }, "2027-01-10").label).toBe("No ar");
    expect(storeChip({ status: "approved", paid_until: "2027-01-09" }, "2027-01-10").label).toBe("Atrasada");
    expect(storeChip({ status: "suspended", paid_until: null }).label).toBe("Suspensa");
    expect(storeChip({ status: "draft", paid_until: null }).label).toBe("Não publicada");
  });
  it("datas no fuso do Brasil", () => {
    expect(today(new Date("2027-01-02T01:00:00Z"))).toBe("2027-01-01");
    expect(brDate("2027-01-09")).toBe("09/01/2027");
  });
});
