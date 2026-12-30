import { StoreArt } from "./StoreArt";

/** Faixa de abertura das telas do painel: cor da loja, mural dela e título grande. */
export function PageHero({ seed, title, children }: { seed: string; title: string; children?: React.ReactNode }) {
  return (
    <header className="page-hero">
      <StoreArt seed={seed} cols={10} rows={4} className="hero-mural" />
      <div className="wrap hero-copy">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
