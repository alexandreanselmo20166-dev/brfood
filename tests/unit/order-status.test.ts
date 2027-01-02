import { expect, test } from "vitest";
import { isFinal, stepsFor } from "../../app/lib/order-status";

test("retirada não tem etapa de entrega", () => {
  expect(stepsFor(true).map((s) => s.status)).toContain("saiu_para_entrega");
  expect(stepsFor(false).map((s) => s.status)).not.toContain("saiu_para_entrega");
});
test("pedido recusado não muda mais", () => {
  expect(isFinal("recusado")).toBe(true);
  expect(isFinal("em_preparo")).toBe(false);
});
