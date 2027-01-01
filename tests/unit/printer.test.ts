import { describe, expect, it } from "vitest";
import { DEFAULT_PRINTER, escpos, parsePrinter, TEST_ORDER } from "../../app/lib/printer";

const text = (bytes: Uint8Array) => String.fromCharCode(...bytes);

describe("cupom ESC/POS", () => {
  it("sai sem acentos e cabe na largura do papel", () => {
    for (const [paper, width] of [["58", 32], ["80", 48]] as const) {
      const out = text(escpos("Açaí da Praça com um nome bem comprido mesmo", TEST_ORDER, paper));
      // eslint-disable-next-line no-control-regex
      const lines = out.replace(/\x1b@|\x1b[Ea][\x00\x01]|\x1dVB\x00/g, "").split("\n");
      expect(Math.max(...lines.map((l) => l.length))).toBeLessThanOrEqual(width);
      expect(out).toContain("Acai 500 ml");
      expect(out).toMatch(/TOTAL +R\$ 30,00/);
    }
  });
  it("configuração inválida volta ao padrão", () => {
    expect(parsePrinter("lixo")).toEqual(DEFAULT_PRINTER);
    expect(parsePrinter('{"mode":"fax","paper":"99","copies":7}')).toEqual(DEFAULT_PRINTER);
  });
});
