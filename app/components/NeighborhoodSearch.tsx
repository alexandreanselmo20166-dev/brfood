import { useEffect, useState } from "react";
import { Form } from "react-router";
import { fetchNeighborhoods } from "../lib/places";
import { Money } from "./Money";

const plain = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

/** Lista os bairros da cidade para marcar vários de uma vez e dar o mesmo preço. */
export function NeighborhoodSearch({ state, city, added }: { state: string; city: string; added: string[] }) {
  const [found, setFound] = useState<string[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [filter, setFilter] = useState("");
  const [chosen, setChosen] = useState<string[]>([]);
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let current = true;
    fetchNeighborhoods(state, city).then(
      (names) => current && setFound(names),
      () => current && setFailed(true),
    );
    return () => { current = false; };
  }, [state, city, attempt]);

  const options = (found ?? []).filter((name) => !added.includes(name));
  const visible = (name: string) => plain(name).includes(plain(filter));

  return (
    <Form method="post" className="form" preventScrollReset>
      {!found && !failed && <p className="note" role="status">Buscando os bairros de {city}…</p>}
      {failed && (
        <>
          <p className="error" role="alert">A busca não respondeu. Tente de novo ou digite o bairro abaixo.</p>
          <button type="button" className="ghost" onClick={() => { setFailed(false); setAttempt(attempt + 1); }}>Buscar de novo</button>
        </>
      )}
      {found && found.length === 0 && <p>Não achei bairros de {city}. Confira o nome da cidade ou digite o bairro abaixo.</p>}
      {options.length > 0 && (
        <>
          <label>Filtrar bairros<input type="search" value={filter} onChange={(e) => setFilter(e.target.value)} /></label>
          <button type="button" className="link-button" onClick={() => setChosen(options.filter(visible))}>Marcar os que aparecem</button>
          <ul className="areas">
            {options.map((name) => (
              <li key={name} hidden={!visible(name)}>
                <label className="choice">
                  <input type="checkbox" name="bairro" value={name} checked={chosen.includes(name)}
                    onChange={(e) => setChosen(e.target.checked ? [...chosen, name] : chosen.filter((n) => n !== name))} />
                  {name}
                </label>
              </li>
            ))}
          </ul>
          <p className="note">Lista do OpenStreetMap (© colaboradores). Pode faltar bairro: complete abaixo.</p>
        </>
      )}
      <label>Não achou? Digite o bairro<input name="bairro" maxLength={80} /></label>
      <Money label="Taxa para os bairros escolhidos" name="valor" required />
      <button className="solid big" name="intent" value="bairros">
        {chosen.length > 1 ? `Salvar ${chosen.length} bairros` : "Salvar bairro"}
      </button>
    </Form>
  );
}
