import { describe, expect, it } from "vitest";
import { authorizeUrl, exchangeCode, pkce } from "../../app/lib/google.server";

describe("login com Google", () => {
  it("calcula o desafio PKCE (exemplo da RFC 7636)", async () => {
    expect((await pkce("dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk")).challenge).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect((await pkce()).verifier).toMatch(/^[\w-]{43}$/);
  });
  it("monta o endereço de autorização", () => {
    const url = new URL(authorizeUrl("https://x.supabase.co", "https://site/loja/a/google", "abc"));
    expect(url.searchParams.get("provider")).toBe("google");
    expect(url.searchParams.get("redirect_to")).toBe("https://site/loja/a/google");
    expect(url.searchParams.get("code_challenge_method")).toBe("s256");
  });
  it("devolve null quando o código é recusado", async () => {
    const no = async () => new Response("{}", { status: 400 });
    const yes = async () => Response.json({ access_token: "t" });
    expect(await exchangeCode("u", "k", "c", "v", no)).toBeNull();
    expect(await exchangeCode("u", "k", "c", "v", yes)).toBe("t");
  });
});
