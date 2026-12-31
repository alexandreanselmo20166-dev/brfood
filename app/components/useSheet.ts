import { useState } from "react";

/** Qual folha está aberta. Fecha sozinha quando o envio dá certo; com erro, fica aberta. */
export function useSheet<T>(result: { error: string | null } | undefined) {
  const [sheet, setSheet] = useState<T | null>(null);
  const [seen, setSeen] = useState(result);
  if (result !== seen) {
    setSeen(result);
    if (result && !result.error) setSheet(null);
  }
  return [sheet, setSheet] as const;
}
