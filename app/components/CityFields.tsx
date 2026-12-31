import { useEffect, useState } from "react";
import { fetchCities, STATES } from "../lib/places";

/** Estado e cidade da loja. As sugestões vêm do IBGE; se ele não responder, dá para digitar. */
export function CityFields({ state, city }: { state: string; city: string }) {
  const [uf, setUf] = useState(state);
  const [cities, setCities] = useState<string[]>([]);
  useEffect(() => {
    let current = true;
    if (uf) fetchCities(uf).then((list) => current && setCities(list), () => current && setCities([]));
    return () => { current = false; };
  }, [uf]);
  return (
    <>
      <label>Estado
        <select name="estado" value={uf} onChange={(e) => setUf(e.target.value)}>
          <option value="">Escolha</option>
          {STATES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </label>
      <label>Cidade<input name="cidade" maxLength={80} defaultValue={city} list="cidades" autoComplete="off" /></label>
      <datalist id="cidades">{cities.map((c) => <option key={c} value={c} />)}</datalist>
    </>
  );
}
