import { StoreArt } from "./StoreArt";

/** Faixa de abertura das telas do painel: cor da loja, mural dela e título grande. */
export function PageHero({ seed, title, cover, children }: { seed: string; title: string; cover?: string | null; children?: React.ReactNode }) {
  return (
    <header className="page-hero">
      {cover ? <img className="hero-mural" src={cover} alt="" /> : <StoreArt seed={seed} cols={10} rows={4} className="hero-mural" />}
      <div className="wrap hero-copy">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
