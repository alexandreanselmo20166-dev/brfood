import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useRevalidator } from "react-router";
import { formatBRL } from "../lib/demo-stores";
import { disablePush, enablePush } from "../lib/push";
import "../styles/alerts.css";

type Waiting = { id: string; number: number; total_cents: number };
const EVERY = 10_000;

/** Três notas curtas, geradas na hora (não há arquivo de áudio). */
function ring(audio: AudioContext) {
  [880, 1175, 880].forEach((hz, i) => {
    const start = audio.currentTime + i * 0.22;
    const tone = audio.createOscillator();
    const volume = audio.createGain();
    tone.type = "square";
    tone.frequency.value = hz;
    volume.gain.setValueAtTime(0.25, start);
    volume.gain.exponentialRampToValueAtTime(0.001, start + 0.2);
    tone.connect(volume).connect(audio.destination);
    tone.start(start);
    tone.stop(start + 0.2);
  });
}

export function OrderAlerts({ slug }: { slug: string }) {
  const [waiting, setWaiting] = useState<Waiting[]>([]);
  const [on, setOn] = useState(false);
  const [muted, setMuted] = useState(false);
  // null: ainda não sabemos; false: este aparelho não recebe com o painel fechado.
  const [push, setPush] = useState<boolean | null>(null);
  const [seen, setSeen] = useState<string[]>([]);
  const audio = useRef<AudioContext | null>(null);
  const known = useRef(new Set<string>());
  const { revalidate } = useRevalidator();
  const onOrdersPage = useLocation().pathname === `/painel/${slug}/pedidos`;
  const ordersUrl = `/painel/${slug}/pedidos`;
  const latest = useRef({ on, seen, onOrdersPage });
  latest.current = { on, seen, onOrdersPage };

  useEffect(() => {
    setOn(localStorage.getItem("avisos") === "1");
    // O navegador só libera som depois de um toque na tela.
    const unlock = () => {
      audio.current ??= new AudioContext();
      void audio.current.resume().then(() => setMuted(false));
    };
    document.addEventListener("pointerdown", unlock);
    return () => document.removeEventListener("pointerdown", unlock);
  }, []);

  useEffect(() => {
    known.current = new Set();
    let alive = true;
    const check = async () => {
      // Sem rede ou sessão vencida: tenta de novo na próxima volta.
      const list = await fetch(`/painel/${slug}/novos`).then((r) => r.json() as Promise<{ orders: Waiting[] }>).then((r) => r.orders).catch(() => null);
      if (!alive || !list) return;
      setWaiting(list);
      const { on, seen, onOrdersPage } = latest.current;
      const fresh = list.filter((o) => !known.current.has(o.id));
      fresh.forEach((o) => known.current.add(o.id));
      if (fresh.length && onOrdersPage) void revalidate();
      if (!on || !list.some((o) => !seen.includes(o.id))) return;
      // O som repete a cada volta enquanto houver pedido sem resposta.
      if (audio.current?.state === "running") ring(audio.current);
      else setMuted(true);
    };
    void check();
    const timer = setInterval(() => void check(), EVERY);
    return () => { alive = false; clearInterval(timer); };
  }, [slug, revalidate]);

  // O recado some sozinho, para não cobrir a tela.
  const [hint, setHint] = useState(false);
  useEffect(() => {
    if (push !== false) return setHint(false);
    setHint(true);
    const timer = setTimeout(() => setHint(false), 8000);
    return () => clearTimeout(timer);
  }, [push]);

  // Renova a inscrição a cada visita: o navegador pode trocar o endereço dela.
  useEffect(() => {
    if (on && "Notification" in window && Notification.permission === "granted") enablePush(slug).then(setPush, () => setPush(false));
  }, [on, slug]);

  // Mantém a tela do balcão acesa enquanto os avisos estão ligados.
  useEffect(() => {
    if (!on || !("wakeLock" in navigator)) return;
    let lock: WakeLockSentinel | undefined;
    const keep = () => {
      if (document.visibilityState === "visible") navigator.wakeLock.request("screen").then((l) => { lock = l; }).catch(() => {});
    };
    keep();
    document.addEventListener("visibilitychange", keep);
    return () => { document.removeEventListener("visibilitychange", keep); void lock?.release(); };
  }, [on]);

  const pending = waiting.filter((o) => !seen.includes(o.id));
  useEffect(() => {
    if (!pending.length) return;
    const title = document.title;
    document.title = `(${pending.length}) Novo pedido`;
    return () => { document.title = title; };
  }, [pending.length]);

  const toggle = () => {
    localStorage.setItem("avisos", on ? "0" : "1");
    setOn(!on);
    if (on) {
      setPush(null);
      void disablePush(slug).catch(() => {});
      return;
    }
    audio.current ??= new AudioContext();
    void audio.current.resume().then(() => audio.current && ring(audio.current));
    enablePush(slug).then(setPush, () => setPush(false));
  };

  const newest = pending[0];
  return (
    <>
      {/* No topo, ao lado do tema. O aviso em si flutua embaixo. */}
      <button type="button" className="alerts-switch" aria-pressed={on} aria-label={on ? "Avisos de pedido ligados" : "Ligar avisos de pedido"} onClick={toggle}>
        <svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
          <path d="M6 9a6 6 0 0 1 12 0c0 6 2 7 2 7H4s2-1 2-7m4 11a2 2 0 0 0 4 0" />
        </svg>
        <span>{on ? "Avisos ligados" : "Ligar avisos"}</span>
      </button>
      <div className="alerts">
        {on && hint && <p className="alerts-hint">Neste aparelho o aviso só chega com o painel aberto. Libere as notificações do navegador.</p>}
        {on && muted && <p className="alerts-hint">Toque na tela para liberar o som.</p>}
        <div role="alert">
        {newest && (
          <div className="alerts-card">
            <p>
              <strong>{pending.length === 1 ? `Novo pedido nº ${newest.number}` : `${pending.length} pedidos novos`}</strong>
              <span>{formatBRL(pending.reduce((sum, o) => sum + o.total_cents, 0))}</span>
            </p>
            {!onOrdersPage && <Link to={ordersUrl} onClick={() => setSeen(waiting.map((o) => o.id))}>Ver pedidos</Link>}
            <button type="button" onClick={() => setSeen(waiting.map((o) => o.id))}>Silenciar</button>
          </div>
        )}
        </div>
      </div>
    </>
  );
}
