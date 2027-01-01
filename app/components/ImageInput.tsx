import { useState } from "react";

/** Reduz a foto no próprio aparelho antes de enviar: foto de celular costuma passar de 4 MB. */
async function shrink(file: File, maxSide: number): Promise<File> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, maxSide / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const context = canvas.getContext("2d");
  if (!context) return file;
  context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  const toBlob = (type: string) => new Promise<Blob | null>((done) => canvas.toBlob(done, type, 0.82));
  let blob = await toBlob("image/webp");
  if (blob?.type !== "image/webp") {
    // Navegadores sem WebP: JPG, com fundo branco no lugar da transparência.
    context.globalCompositeOperation = "destination-over";
    context.fillStyle = "white";
    context.fillRect(0, 0, canvas.width, canvas.height);
    blob = await toBlob("image/jpeg");
  }
  return blob ? new File([blob], "imagem", { type: blob.type }) : file;
}

type Props = { name: string; label: string; maxSide: number; current?: string | null; required?: boolean };

export function ImageInput({ name, label, maxSide, current, required }: Props) {
  const [preview, setPreview] = useState<string | null>(null);
  async function onChange(event: React.ChangeEvent<HTMLInputElement>) {
    const input = event.currentTarget;
    const file = input.files?.[0];
    if (!file) return setPreview(null);
    // Se a redução falhar, segue o arquivo original e o servidor confere.
    const small = await shrink(file, maxSide).catch(() => file);
    const transfer = new DataTransfer();
    transfer.items.add(small);
    input.files = transfer.files;
    setPreview(URL.createObjectURL(small));
  }
  return (
    <label className="upload">
      {!(preview ?? current) && (
        <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
          <path d="M4 8h3l2-3h6l2 3h3v11H4z" /><circle cx="12" cy="13" r="3.5" />
        </svg>
      )}
      {label}
      {(preview ?? current) && <img src={preview ?? current ?? ""} alt="" />}
      <input type="file" name={name} accept="image/jpeg,image/png,image/webp" required={required} onChange={onChange} />
    </label>
  );
}
