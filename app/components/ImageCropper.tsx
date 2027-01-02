import { useEffect, useRef, useState } from "react";
import { fitZoom, placeImage } from "../lib/crop";

const FRAMES = { logo: { width: 600, height: 600 }, capa: { width: 1600, height: 1000 } };
const LABEL = { logo: "Logo da loja", capa: "Capa (fundo do topo)" };
type Shape = "quadrado" | "redondo";

/** Escolher, arrastar e aproximar a logo ou a capa, vendo como fica na loja antes de salvar. */
export function ImageCropper({ kind, current, storeName }: { kind: keyof typeof FRAMES; current: string | null; storeName: string }) {
  const frame = FRAMES[kind];
  const [image, setImage] = useState<ImageBitmap | null>(null);
  const [failed, setFailed] = useState(false);
  const [shape, setShape] = useState<Shape>(current?.includes("forma=redondo") ? "redondo" : "quadrado");
  const [view, setView] = useState({ zoom: 1, x: 0, y: 0 });
  const [result, setResult] = useState<string | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const output = useRef<HTMLInputElement>(null);
  const drag = useRef<{ x: number; y: number } | null>(null);
  const round = kind === "logo" && shape === "redondo";

  async function open(source: () => Promise<Blob>) {
    const bitmap = await source().then(createImageBitmap).catch(() => null);
    setFailed(!bitmap);
    setImage(bitmap);
    setView({ zoom: 1, x: 0, y: 0 });
  }

  /** Arrasta em pontos da imagem final, já parando nas bordas. */
  const move = (dx: number, dy: number) => setView((v) => {
    if (!image) return v;
    const { x, y } = placeImage(image, frame, v.zoom, v.x + dx, v.y + dy);
    return { ...v, x, y };
  });

  // O que aparece na moldura é exatamente o que será enviado.
  useEffect(() => {
    const element = canvas.current;
    const context = element?.getContext("2d");
    if (!element || !context || !image) return;
    context.clearRect(0, 0, frame.width, frame.height);
    context.save();
    if (round) {
      context.beginPath();
      context.arc(frame.width / 2, frame.height / 2, frame.width / 2, 0, Math.PI * 2);
      context.clip();
    }
    context.fillStyle = "#fff";
    context.fillRect(0, 0, frame.width, frame.height);
    const at = placeImage(image, frame, view.zoom, view.x, view.y);
    context.drawImage(image, at.left, at.top, at.width, at.height);
    context.restore();
    let latest = true;
    const toBlob = (type: string) => new Promise<Blob | null>((done) => element.toBlob(done, type, 0.85));
    void (async () => {
      let blob = await toBlob("image/webp");
      // Navegadores sem WebP devolvem PNG, pesado demais para a capa.
      if (blob && blob.type !== "image/webp" && kind === "capa") blob = await toBlob("image/jpeg");
      if (!latest || !blob || !output.current) return;
      const transfer = new DataTransfer();
      transfer.items.add(new File([blob], "imagem", { type: blob.type }));
      output.current.files = transfer.files;
      setResult(URL.createObjectURL(blob));
    })();
    return () => { latest = false; };
  }, [image, round, view, frame, kind]);

  // Libera a prévia anterior.
  useEffect(() => () => { if (result) URL.revokeObjectURL(result); }, [result]);

  const onKey = (event: React.KeyboardEvent) => {
    const step = { ArrowLeft: [-20, 0], ArrowRight: [20, 0], ArrowUp: [0, -20], ArrowDown: [0, 20] }[event.key];
    if (!step) return;
    event.preventDefault();
    move(step[0] ?? 0, step[1] ?? 0);
  };

  const shown = image ? result : current;
  return (
    <div className="cropper" data-kind={kind}>
      <label className="upload">
        {image ? "Escolher outra imagem" : "Escolher imagem"}
        <input type="file" accept="image/jpeg,image/png,image/webp" required={!image} aria-label={LABEL[kind]}
          onChange={(e) => { const file = e.currentTarget.files?.[0]; if (file) void open(async () => file); }} />
      </label>
      {!image && current && (
        <button type="button" className="link-button" onClick={() => void open(async () => (await fetch(current)).blob())}>Ajustar a imagem atual</button>
      )}
      {failed && <p className="error" role="alert">Não deu para abrir essa imagem. Use JPG, PNG ou WebP.</p>}
      <input ref={output} type="file" name="imagem" hidden />
      {kind === "logo" && <input type="hidden" name="formato" value={shape} />}
      {image && (
        <>
          <canvas
            ref={canvas} width={frame.width} height={frame.height} tabIndex={0} data-shape={round ? "redondo" : "quadrado"} role="img"
            aria-label="Recorte da imagem. Arraste ou use as setas para posicionar." onKeyDown={onKey}
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
            onPointerMove={(e) => {
              if (!drag.current) return;
              const ratio = frame.width / e.currentTarget.clientWidth;
              move((e.clientX - drag.current.x) * ratio, (e.clientY - drag.current.y) * ratio);
              drag.current = { x: e.clientX, y: e.clientY };
            }}
            onPointerUp={() => { drag.current = null; }}
            onPointerCancel={() => { drag.current = null; }}
          />
          <p className="note">Arraste a imagem para posicionar.</p>
          <label className="cropper-zoom">Zoom
            <input type="range" min={fitZoom(image, frame)} max={4} step={0.01} value={view.zoom} onChange={(e) => {
              const zoom = Number(e.target.value);
              setView((v) => ({ zoom, ...placeImage(image, frame, zoom, v.x, v.y) }));
            }} />
          </label>
        </>
      )}
      {kind === "logo" && (
        <fieldset className="cropper-shape">
          <legend>Formato</legend>
          {(["quadrado", "redondo"] as const).map((option) => (
            <label key={option} className="choice">
              <input type="radio" name="formato-escolha" checked={shape === option} onChange={() => setShape(option)} />
              {option === "quadrado" ? "Quadrado" : "Redondo"}
            </label>
          ))}
        </fieldset>
      )}
      {shown && (
        <figure className="cropper-preview">
          <figcaption>Como vai ficar na loja</figcaption>
          {kind === "logo" ? (
            <div className="preview-hero">
              <img className="preview-logo" data-shape={shape} src={shown} alt="Prévia da logo" />
              <strong>{storeName}</strong>
            </div>
          ) : (
            <>
              <p className="note">No celular (aparece o meio da imagem)</p>
              <div className="preview-cover phone"><img src={shown} alt="Prévia no celular" /><strong>{storeName}</strong></div>
              <p className="note">No computador (aparece a faixa do meio)</p>
              <div className="preview-cover desktop"><img src={shown} alt="Prévia no computador" /><strong>{storeName}</strong></div>
            </>
          )}
        </figure>
      )}
    </div>
  );
}
