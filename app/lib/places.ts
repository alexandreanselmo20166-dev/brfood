/** Cidades (IBGE) e bairros (OpenStreetMap). As consultas saem do navegador do lojista e levam só estado e cidade. */
export const STATES = ["AC", "AL", "AP", "AM", "BA", "CE", "DF", "ES", "GO", "MA", "MT", "MS", "MG", "PA", "PB", "PR",
  "PE", "PI", "RJ", "RN", "RS", "RO", "RR", "SC", "SP", "SE", "TO"] as const;

export async function fetchCities(state: string, fetcher: typeof fetch = fetch): Promise<string[]> {
  const response = await fetcher(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${state}/municipios`);
  if (!response.ok) throw new Error(`IBGE ${response.status}`);
  return ((await response.json()) as { nome: string }[]).map((c) => c.nome);
}

export function neighborhoodQuery(state: string, city: string): string {
  const name = city.replace(/["\\\n]/g, "");
  return `[out:json][timeout:25];
area["ISO3166-2"="BR-${state}"]->.uf;
rel(area.uf)["boundary"="administrative"]["admin_level"="8"]["name"="${name}"];
map_to_area->.cidade;
(
  nwr(area.cidade)["place"~"^(suburb|neighbourhood|quarter)$"];
  rel(area.cidade)["boundary"="administrative"]["admin_level"="10"];
);
out tags;`;
}

/** Nomes sem repetição, em ordem alfabética. */
export function neighborhoodNames(body: { elements?: { tags?: { name?: string } }[] }): string[] {
  const names = (body.elements ?? []).map((e) => e.tags?.name?.trim() ?? "").filter((n) => n.length >= 2 && n.length <= 80);
  return [...new Set(names)].sort((a, b) => a.localeCompare(b, "pt-BR"));
}

export async function fetchNeighborhoods(state: string, city: string, fetcher: typeof fetch = fetch): Promise<string[]> {
  const response = await fetcher("https://overpass-api.de/api/interpreter", {
    method: "POST",
    body: new URLSearchParams({ data: neighborhoodQuery(state, city) }),
    signal: AbortSignal.timeout(30_000),
  });
  if (!response.ok) throw new Error(`OpenStreetMap ${response.status}`);
  return neighborhoodNames((await response.json()) as Parameters<typeof neighborhoodNames>[0]);
}
