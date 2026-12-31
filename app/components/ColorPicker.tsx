import { useRef, useState } from "react";
import { hexToHsv, hsvToHex, type Hsv } from "../lib/color";

type Props = { label: string; value: string; onChange: (hex: string) => void };

const clamp = (n: number) => Math.min(1, Math.max(0, n));

/** Paleta: arraste no quadro para o tom, na barra para a cor. Funciona com dedo, mouse e setas. */
export function ColorPicker({ label, value, onChange }: Props) {
  const [hsv, setHsv] = useState(() => hexToHsv(value));
  const [typed, setTyped] = useState<string | null>(null);
  const area = useRef<HTMLDivElement>(null);
  // A cor pode mudar por fora (atalhos). Comparar em hex preserva o matiz quando a cor é cinza.
  if (hsvToHex(hsv) !== value.toLowerCase()) setHsv(hexToHsv(value));

  const pick = (next: Hsv) => {
    setHsv(next);
    setTyped(null);
    onChange(hsvToHex(next));
  };
  const drag = (event: React.PointerEvent) => {
    const box = area.current?.getBoundingClientRect();
    if (!box) return;
    pick({ h: hsv.h, s: clamp((event.clientX - box.left) / box.width), v: clamp(1 - (event.clientY - box.top) / box.height) });
  };
  const keys = (event: React.KeyboardEvent) => {
    const step: Record<string, [number, number]> = { ArrowLeft: [-0.02, 0], ArrowRight: [0.02, 0], ArrowUp: [0, 0.02], ArrowDown: [0, -0.02] };
    const move = step[event.key];
    if (!move) return;
    event.preventDefault();
    pick({ h: hsv.h, s: clamp(hsv.s + move[0]), v: clamp(hsv.v + move[1]) });
  };

  return (
    <div className="picker" role="group" aria-label={label}>
      <span>{label}</span>
      <div
        ref={area} className="picker-area" tabIndex={0} role="slider" aria-label={`Tom de ${label}`}
        aria-valuenow={Math.round(hsv.s * 100)} aria-valuemin={0} aria-valuemax={100} aria-valuetext={value}
        style={{ backgroundColor: `hsl(${hsv.h} 100% 50%)` }}
        onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag(e); }}
        onPointerMove={(e) => { if (e.buttons) drag(e); }}
        onKeyDown={keys}
      >
        <span className="picker-dot" style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%`, background: value }} />
      </div>
      <input className="picker-hue" type="range" min={0} max={359} value={Math.round(hsv.h)} aria-label={`Matiz de ${label}`}
        onChange={(e) => pick({ ...hsv, h: Number(e.target.value) })} />
      <label className="picker-code">Código
        <input value={typed ?? value} maxLength={7} spellCheck={false}
          onChange={(e) => {
            const text = e.target.value.trim();
            setTyped(text);
            if (/^#[0-9a-f]{6}$/i.test(text)) onChange(text.toLowerCase());
          }}
          onBlur={() => setTyped(null)} />
      </label>
    </div>
  );
}
