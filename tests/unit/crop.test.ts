import { describe, expect, it } from "vitest";
import { fitZoom, placeImage } from "../../app/lib/crop";

const square = { width: 600, height: 600 };
const wide = { width: 1000, height: 500 };

describe("recorte de imagem", () => {
  it("cobre a moldura no zoom 1 e não deixa o arrasto abrir buraco", () => {
    expect(placeImage(wide, square, 1, 999, 999)).toEqual({ left: 0, top: 0, width: 1200, height: 600, x: 300, y: 0 });
  });
  it("no zoom mínimo a imagem aparece inteira", () => {
    expect(placeImage(wide, square, fitZoom(wide, square), 0, 0)).toMatchObject({ left: 0, top: 150, width: 600, height: 300 });
  });
});
