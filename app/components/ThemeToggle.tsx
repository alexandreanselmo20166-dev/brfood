export function ThemeToggle({ compact = false }: { compact?: boolean }) {
  function toggle(button: HTMLElement) {
    const root = document.documentElement;
    // O que está na tela: a loja abre clara mesmo com o aparelho no escuro.
    const shown = getComputedStyle(button).colorScheme;
    const current = root.dataset.theme ?? (shown !== "light" && matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    // Cookie (e não localStorage) para o servidor já renderizar no tema certo, sem piscar.
    document.cookie = `tema=${next}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  }
  return (
    <button type="button" className={compact ? "theme compact" : "theme"} onClick={(e) => toggle(e.currentTarget)} aria-label={compact ? "Trocar tema" : undefined} title={compact ? "Trocar tema" : undefined}>
      {compact ? (
        <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" strokeWidth="2" />
          <path d="M12 3a9 9 0 0 1 0 18z" fill="currentColor" />
        </svg>
      ) : "Trocar tema"}
    </button>
  );
}
