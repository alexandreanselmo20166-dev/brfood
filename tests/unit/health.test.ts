import { describe, expect, it } from "vitest";
import { checkSupabase } from "../../app/lib/health";
import { withSecurityHeaders } from "../../app/lib/security-headers";
import { robotsTxt } from "../../app/lib/robots";

const respond = (status: number) => (async () => new Response(null, { status })) as typeof fetch;

describe("checkSupabase", () => {
  it("não chama a rede sem configuração", async () => {
    const fail = (() => {
      throw new Error("não deveria chamar");
    }) as typeof fetch;
    expect(await checkSupabase("", "", fail)).toBe("nao_configurado");
  });
  it("ok quando o serviço responde 200", async () => {
    expect(await checkSupabase("https://x", "k", respond(200))).toBe("ok");
  });
  it("indisponível em erro HTTP ou de rede", async () => {
    expect(await checkSupabase("https://x", "k", respond(500))).toBe("indisponivel");
    const offline = (async () => Promise.reject(new Error("offline"))) as typeof fetch;
    expect(await checkSupabase("https://x", "k", offline)).toBe("indisponivel");
  });
});

describe("withSecurityHeaders", () => {
  it("adiciona cabeçalhos e preserva status e corpo", async () => {
    const out = withSecurityHeaders(new Response("oi", { status: 201 }));
    expect(out.status).toBe(201);
    expect(out.headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(await out.text()).toBe("oi");
  });
});

describe("robotsTxt", () => {
  it("libera indexação somente em produção", () => {
    expect(robotsTxt("production")).toContain("Allow: /");
    expect(robotsTxt("preview")).toContain("Disallow: /");
    expect(robotsTxt("development")).toContain("Disallow: /");
  });
});
