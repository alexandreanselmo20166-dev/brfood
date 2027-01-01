import { useEffect, useRef, useState } from "react";
import { ProductArt } from "./ProductArt";
import { selectionError, unitPrice } from "../lib/cart";
import { formatBRL } from "../lib/demo-stores";
import type { Product } from "../lib/store";

type Props = { product: Product; category: string; onClose: () => void; onAdd: (optionIds: string[], removed: string[], note: string) => void };

export function ProductDialog({ product, category, onClose, onAdd }: Props) {
  const ref = useRef<HTMLDialogElement>(null);
  const [chosen, setChosen] = useState<string[]>([]);
  const [removed, setRemoved] = useState<string[]>([]);
  const [note, setNote] = useState("");
  const [error, setError] = useState<string | null>(null);
  useEffect(() => ref.current?.showModal(), []);

  const total = unitPrice(product, chosen);

  return (
    <dialog ref={ref} className="sheet" onClose={onClose} aria-labelledby="produto">
      <div className="sheet-art">
        <ProductArt name={product.name} category={category} image={product.image} />
      </div>
      <div className="sheet-body">
      <h2 id="produto">{product.name}</h2>
      <p>{product.description}</p>
      {product.groups.map((group) => (
        <fieldset key={group.id}>
          <legend>
            {group.name} <small>{group.min > 0 ? "obrigatório" : `até ${group.max}`}
              {group.max > 1 && group.rule === "max" && ", vale o mais caro"}
              {group.max > 1 && group.rule === "avg" && ", vale a média"}</small>
          </legend>
          {group.options.map((option) => (
            <label key={option.id} className="choice">
              <input
                type={group.min === 1 && group.max === 1 ? "radio" : "checkbox"}
                name={group.id}
                checked={chosen.includes(option.id)}
                onChange={(event) => {
                  setError(null);
                  const siblings = group.max === 1 ? group.options.map((o) => o.id) : [option.id];
                  const rest = chosen.filter((id) => !siblings.includes(id));
                  setChosen(event.target.checked ? [...rest, option.id] : rest);
                }}
              />
              <span>{option.name}</span>
              {option.priceCents > 0 && <span>{group.rule === "sum" && !(group.name === "Tamanho" && product.priceCents === 0) && "+ "}{formatBRL(option.priceCents)}</span>}
            </label>
          ))}
        </fieldset>
      ))}
      {!!product.ingredients?.length && (
        <fieldset>
          <legend>Quer tirar algo? <small>desmarque</small></legend>
          {product.ingredients.map((ingredient) => (
            <label key={ingredient} className="choice">
              <input type="checkbox" checked={!removed.includes(ingredient)}
                onChange={(event) => setRemoved(event.target.checked ? removed.filter((i) => i !== ingredient) : [...removed, ingredient])} />
              <span>{ingredient}</span>
              {removed.includes(ingredient) && <span>sem</span>}
            </label>
          ))}
        </fieldset>
      )}
      <label className="item-note">Alguma observação?
        <input value={note} maxLength={140} onChange={(event) => setNote(event.target.value)} placeholder="Ex.: ponto da carne, molho à parte" />
      </label>
      {error && <p className="error" role="alert">{error}</p>}
      </div>
      <div className="actions">
        <button type="button" className="ghost" onClick={() => ref.current?.close()}>Voltar</button>
        <button
          type="button"
          className="solid"
          onClick={() => {
            const problem = selectionError(product, chosen);
            if (problem) return setError(problem);
            onAdd(chosen, removed, note);
            ref.current?.close();
          }}
        >
          Adicionar {formatBRL(total)}
        </button>
      </div>
    </dialog>
  );
}
