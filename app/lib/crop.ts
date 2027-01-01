export type Frame = { width: number; height: number };
type Size = Frame;

const scales = (image: Size, frame: Frame) => [frame.width / image.width, frame.height / image.height];

/** Onde desenhar a imagem dentro da moldura. Zoom 1: a imagem cobre a moldura inteira. */
export function placeImage(image: Size, frame: Frame, zoom: number, x: number, y: number) {
  const scale = Math.max(...scales(image, frame)) * zoom;
  const width = image.width * scale;
  const height = image.height * scale;
  // O arrasto para na borda: a imagem não foge da moldura.
  const clamp = (value: number, room: number) => Math.max(-Math.abs(room) / 2, Math.min(Math.abs(room) / 2, value));
  const dx = clamp(x, width - frame.width);
  const dy = clamp(y, height - frame.height);
  return { left: (frame.width - width) / 2 + dx, top: (frame.height - height) / 2 + dy, width, height, x: dx, y: dy };
}

/** Menor zoom útil: a imagem inteira aparece. */
export const fitZoom = (image: Size, frame: Frame) => Math.min(...scales(image, frame)) / Math.max(...scales(image, frame));
