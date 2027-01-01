import { useEffect, useState } from "react";
import { Link } from "react-router";
import { PageHero } from "../components/PageHero";
import { Receipt } from "../components/Receipt";
import { dbContext, loadStore, requireUserMiddleware, userContext } from "../lib/panel.server";
import { DEFAULT_PRINTER, escpos, loadPrinter, savePrinter, TEST_ORDER, type PrinterSettings } from "../lib/printer";
import { connect, send } from "../lib/printer-device";
import type { Route } from "./+types/panel-printer";

export const middleware: Route.MiddlewareFunction[] = [requireUserMiddleware];

export async function loader({ params, context }: Route.LoaderArgs) {
  const { store } = await loadStore(context.get(dbContext), context.get(userContext).id, params.slug);
  return { slug: store.slug, name: store.name };
}

const MODES = [
  ["sistema", "Impressora do aparelho", "Qualquer impressora já instalada. Abre a janela de imprimir."],
  ["usb", "USB direto", "Imprime sem janela. Chrome no computador ou Android."],
  ["bluetooth", "Bluetooth direto", "Imprime sem janela. Chrome no computador ou Android, com impressora Bluetooth BLE."],
] as const;

export default function PanelPrinter({ loaderData }: Route.ComponentProps) {
  const { slug, name } = loaderData;
  const [settings, setSettings] = useState<PrinterSettings>(DEFAULT_PRINTER);
  const [status, setStatus] = useState<{ ok: boolean; text: string } | null>(null);
  const [test, setTest] = useState(0);
  const [origin, setOrigin] = useState("");
  useEffect(() => { setSettings(loadPrinter()); setOrigin(location.origin); }, []);
  useEffect(() => { if (test) window.print(); }, [test]);

  const change = (patch: Partial<PrinterSettings>) => {
    const next = { ...settings, ...patch };
    setSettings(next);
    savePrinter(next);
    setStatus(null);
  };
  const run = async (action: () => Promise<string>) => {
    try { setStatus({ ok: true, text: await action() }); }
    catch (error) { setStatus({ ok: false, text: error instanceof Error ? error.message : "Não deu certo. Tente de novo." }); }
  };
  const { mode } = settings;

  return (
    <>
      <PageHero title="Impressora">
        <p>Vale para este aparelho. Configure em cada computador ou celular que recebe pedidos.</p>
        <p><Link className="hero-button" to={`/painel/${slug}/pedidos`}>Voltar aos pedidos</Link></p>
      </PageHero>
      <div className="wrap stack printer">
        <fieldset>
          <legend>Como a impressora está ligada</legend>
          {MODES.map(([value, label, help]) => (
            <label key={value} className="choice">
              <input type="radio" name="modo" checked={mode === value} onChange={() => change({ mode: value })} />
              <span><strong>{label}</strong><small>{help}</small></span>
            </label>
          ))}
        </fieldset>

        {mode === "sistema" && (
          <details className="silent">
            <summary>Imprimir sem abrir a janela (Windows)</summary>
            <ol>
              <li>Em Configurações do Windows, Impressoras e scanners, desligue “Permitir que o Windows gerencie minha impressora padrão”.</li>
              <li>Clique na impressora de cupom e escolha “Definir como padrão”.</li>
              <li>Na área de trabalho, copie o atalho do Chrome e chame de “Pedidos”.</li>
              <li>Botão direito no atalho, Propriedades. No campo Destino, depois do que já está escrito, dê um espaço e cole:
                <code>--kiosk-printing --user-data-dir="C:\painel-loja" {origin}/entrar</code>
              </li>
              <li>Abra o painel sempre por esse atalho, entre com a sua conta e toque em “Imprimir teste”.</li>
            </ol>
          </details>
        )}

        {mode !== "sistema" && (
          <button type="button" className="solid big" onClick={() => run(async () => `Conectada: ${await connect(mode)}`)}>Conectar impressora</button>
        )}

        <fieldset>
          <legend>Largura do papel</legend>
          {(["80", "58"] as const).map((paper) => (
            <label key={paper} className="choice"><input type="radio" name="papel" checked={settings.paper === paper} onChange={() => change({ paper })} /><span>{paper} mm</span></label>
          ))}
        </fieldset>

        <fieldset>
          <legend>Ao aceitar um pedido</legend>
          <label className="choice"><input type="checkbox" checked={settings.auto} onChange={(e) => change({ auto: e.target.checked })} /><span>Imprimir automaticamente</span></label>
          {mode !== "sistema" && <label className="choice"><input type="checkbox" checked={settings.copies === 2} onChange={(e) => change({ copies: e.target.checked ? 2 : 1 })} /><span>Imprimir duas vias (cozinha e entrega)</span></label>}
        </fieldset>

        <button type="button" className="ghost" onClick={() => {
          if (mode === "sistema") setTest((n) => n + 1);
          else void run(async () => { await send(mode, escpos(name, TEST_ORDER, settings.paper), 1); return "Teste enviado. Confira o papel."; });
        }}>Imprimir teste</button>
        {status && <p className={status.ok ? "saved" : "error"} role="status">{status.text}</p>}
      </div>
      {test > 0 && <Receipt store={name} order={TEST_ORDER} paper={settings.paper} />}
    </>
  );
}
