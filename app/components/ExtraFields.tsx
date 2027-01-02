import { useState } from "react";

type Props = { legend: string; field: "adicional" | "tamanho"; item: string; placeholders: string[]; start?: number; hint?: string };

/** Campos "nome + valor", com quantas linhas forem precisas. */
function PriceRows({ legend, field, item, placeholders, start = 1, hint }: Props) {
  const [rows, setRows] = useState(start);
  return (
    <fieldset className="extras">
      <legend>{legend}</legend>
      {hint && <p className="note">{hint}</p>}
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <label>{item} {i + 1}<input name={`${field}_nome`} maxLength={60} placeholder={placeholders[i] ?? ""} /></label>
          <label>Valor do {item.toLowerCase()} {i + 1}<input name={`${field}_preco`} inputMode="decimal" placeholder="0,00" /></label>
        </div>
      ))}
      {rows < 20 && <button type="button" className="ghost" onClick={() => setRows(rows + 1)}>+ Outro {item.toLowerCase()}</button>}
    </fieldset>
  );
}

export const ExtraFields = () => <PriceRows legend="Adicionais (opcional)" field="adicional" item="Adicional" placeholders={["Nome do adicional"]} />;

export const SizeFields = ({ legend = "Tamanhos (opcional)" }: { legend?: string }) => (
  <PriceRows legend={legend} field="tamanho" item="Tamanho" placeholders={["300 ml", "500 ml"]} start={2}
    hint="O valor de cada tamanho é o preço final. O cliente escolhe um." />
);
