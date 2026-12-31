import { describe, expect, it } from "vitest";
import { neighborhoodNames, neighborhoodQuery } from "../../app/lib/places";

describe("bairros", () => {
  it("tira repetidos e vazios e ordena em português", () => {
    const body = { elements: [{ tags: { name: "Vila Nova" } }, { tags: { name: "Águas Claras" } }, { tags: { name: "Vila Nova " } }, { tags: {} }, {}] };
    expect(neighborhoodNames(body)).toEqual(["Águas Claras", "Vila Nova"]);
  });
  it("não deixa o nome da cidade quebrar a consulta", () => {
    expect(neighborhoodQuery("SP", 'Itu"];out;')).toContain('["name"="Itu];out;"]');
  });
});
