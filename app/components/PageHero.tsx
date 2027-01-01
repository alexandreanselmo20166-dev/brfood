/** Faixa de abertura das telas do painel: letreiro com título grande e, se houver, a capa. */
export function PageHero({ title, cover, children }: { title: string; cover?: string | null; children?: React.ReactNode }) {
  return (
    <header className="page-hero">
      {cover && <img className="hero-mural" src={cover} alt="" />}
      <div className="wrap hero-copy">
        <h1>{title}</h1>
        {children}
      </div>
    </header>
  );
}
