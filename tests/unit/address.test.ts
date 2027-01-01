import { describe, expect, it } from "vitest";
import { parseAddress, readAddress } from "../../app/lib/address";

const form = (fields: Record<string, string>) => {
  const data = new FormData();
  for (const [name, value] of Object.entries(fields)) data.set(name, value);
  return data;
};

describe("endereço", () => {
  it("monta e lê de volta, com e sem complemento", () => {
    for (const complemento of ["casa 2, fundos", ""]) {
      const text = readAddress(form({ rua: "Rua das Flores, bloco A", numero: "10", complemento, referencia: "portão azul. Fundos" }));
      expect(parseAddress(text)).toEqual({ street: "Rua das Flores, bloco A", number: "10", complement: complemento, reference: "portão azul. Fundos" });
    }
  });
  it("exige rua, número e ponto de referência", () => {
    expect(readAddress(form({ rua: "Rua A", numero: "1" }))).toBeNull();
    expect(parseAddress("Rua antiga 10, Centro")).toBeNull();
  });
  it("cabe no limite do pedido mesmo com tudo no máximo", () => {
    const big = "x".repeat(200);
    expect(readAddress(form({ rua: big, numero: big, complemento: big, referencia: big }))?.length).toBeLessThanOrEqual(300);
  });
});
