export function ThemeToggle() {
  function toggle() {
    const root = document.documentElement;
    const current = root.dataset.theme ?? (matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light");
    const next = current === "dark" ? "light" : "dark";
    root.dataset.theme = next;
    // Cookie (e não localStorage) para o servidor já renderizar no tema certo, sem piscar.
    document.cookie = `tema=${next}; Path=/; Max-Age=31536000; SameSite=Lax; Secure`;
  }
  return (
    <button type="button" className="theme" onClick={toggle}>
      Trocar tema
    </button>
  );
}
