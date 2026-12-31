import { useEffect, useId, useRef } from "react";

/** Folha que sobe por cima da tela: um assunto por vez. */
export function Sheet({ title, error, onClose, children }: { title: string; error?: string | null | undefined; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  const id = useId();
  useEffect(() => ref.current?.showModal(), []);
  return (
    <dialog ref={ref} className="sheet editor" onClose={onClose} aria-labelledby={id}>
      <header>
        <h2 id={id}>{title}</h2>
        <button type="button" className="ghost" onClick={() => ref.current?.close()}>Fechar</button>
      </header>
      <div className="sheet-body">
        {error && <p className="error toast" role="alert">{error}</p>}
        {children}
      </div>
    </dialog>
  );
}
