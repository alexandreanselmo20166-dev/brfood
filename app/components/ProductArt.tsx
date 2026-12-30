import { dishFor } from "../lib/dish";
import { Plate } from "./Plate";
import { StoreArt } from "./StoreArt";

/** Sem foto: fundo de azulejos da loja com a ilustração do prato (ou a inicial do nome). */
export function ProductArt({ name, category }: { name: string; category: string }) {
  const dish = dishFor(name, category);
  return (
    <span className="art" aria-hidden="true">
      <StoreArt seed={name} cols={4} rows={4} className="art-tiles" />
      {dish ? <Plate dish={dish} /> : <span className="art-letter">{name.slice(0, 1).toUpperCase()}</span>}
    </span>
  );
}
