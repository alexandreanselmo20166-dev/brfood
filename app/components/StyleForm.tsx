import { Form } from "react-router";
import { contrast } from "../lib/color";
import { FONTS, type Font } from "../lib/fonts";
import { textOn } from "../lib/theme";
import { ColorPicker } from "./ColorPicker";

const SWATCHES = [
  ["#1b3fb5", "azul cobalto"], ["#8a2b12", "tijolo"], ["#1f6b45", "verde folha"], ["#5b1f6e", "açaí"],
  ["#b3123f", "framboesa"], ["#e86a10", "laranja"], ["#ffc21a", "manga"], ["#1c1c22", "carvão"],
] as const;

export type Style = { color: string; heroText: string | null; textColor: string | null; titleScale: number; textScale: number; font: Font };

/** Cor opcional: desligada, a página escolhe sozinha a que se lê melhor. */
function OptionalColor({ name, label, value, fallback, background, onChange }:
  { name: string; label: string; value: string | null; fallback: string; background: string; onChange: (v: string | null) => void }) {
  return (
    <div className="optional-color">
      <input type="hidden" name={name} value={value ?? ""} />
      <label className="choice">
        <input type="checkbox" checked={value !== null} onChange={(e) => onChange(e.target.checked ? fallback : null)} />
        Escolher a {label.toLowerCase()}
      </label>
      {value !== null && (
        <>
          <ColorPicker label={label} value={value} onChange={onChange} />
          {contrast(value, background) < 4.5 && <p className="error">Essa cor pode ficar difícil de ler sobre o fundo.</p>}
        </>
      )}
    </div>
  );
}

export function StyleForm({ name, value, onChange }: { name: string; value: Style; onChange: (next: Style) => void }) {
  const set = (patch: Partial<Style>) => onChange({ ...value, ...patch });
  return (
    <Form method="post" className="form" preventScrollReset>
      <div className="style-preview" data-font={value.font} aria-hidden="true" style={{ "--p-title": value.titleScale / 100, "--p-text": value.textScale / 100 } as React.CSSProperties}>
        <div style={{ background: value.color, color: value.heroText ?? textOn(value.color) }}><strong>{name}</strong></div>
        <div style={{ color: value.textColor ?? "#0e1433" }}><strong>Nome do produto</strong><span>Descrição que o cliente lê no cardápio.</span></div>
      </div>

      <fieldset className="font-picker">
        <legend>Tipo de letra</legend>
        {FONTS.map(([id, label]) => (
          <label key={id} className="choice" data-font={id}>
            <input type="radio" name="letra" value={id} checked={value.font === id} onChange={() => set({ font: id })} />
            <span className="sample">{name}</span>
            <small>{label}</small>
          </label>
        ))}
      </fieldset>

      <input type="hidden" name="cor" value={value.color} />
      <ColorPicker label="Cor da loja" value={value.color} onChange={(color) => set({ color })} />
      <div className="swatches">
        {SWATCHES.map(([hex, label]) => (
          <button type="button" key={hex} style={{ background: hex }} aria-label={`Usar ${label}`} aria-pressed={value.color === hex} onClick={() => set({ color: hex })} />
        ))}
      </div>

      <OptionalColor name="cor_topo" label="Cor das letras do topo" value={value.heroText} fallback={textOn(value.color) === "#000000" ? "#000000" : "#fbfcff"}
        background={value.color} onChange={(heroText) => set({ heroText })} />
      <OptionalColor name="cor_texto" label="Cor das letras do cardápio" value={value.textColor} fallback="#0e1433"
        background="#ffffff" onChange={(textColor) => set({ textColor })} />
      {value.textColor !== null && <p className="note">No tema escuro, o cardápio usa letras claras para continuar legível.</p>}

      <label>Tamanho dos títulos: {value.titleScale}%
        <input name="titulo" type="range" min={80} max={130} step={5} value={value.titleScale} onChange={(e) => set({ titleScale: Number(e.target.value) })} />
      </label>
      <label>Tamanho dos textos: {value.textScale}%
        <input name="texto" type="range" min={90} max={130} step={5} value={value.textScale} onChange={(e) => set({ textScale: Number(e.target.value) })} />
      </label>
      <button className="solid big" name="intent" value="estilo">Salvar cores e letras</button>
    </Form>
  );
}
