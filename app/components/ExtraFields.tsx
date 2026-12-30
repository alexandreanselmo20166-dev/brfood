import { useState } from "react";

/** Campos "adicional + valor", com quantas linhas forem precisas. */
export function ExtraFields() {
  const [rows, setRows] = useState(1);
  return (
    <fieldset className="extras">
      <legend>Adicionais (opcional)</legend>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i}>
          <label>Adicional {i + 1}<input name="adicional_nome" maxLength={60} placeholder="Queijo extra" /></label>
          <label>Valor {i + 1}<input name="adicional_preco" inputMode="decimal" placeholder="3,50" /></label>
        </div>
      ))}
      {rows < 20 && <button type="button" className="ghost" onClick={() => setRows(rows + 1)}>+ Outro adicional</button>}
    </fieldset>
  );
}
