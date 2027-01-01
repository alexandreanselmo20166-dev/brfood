/** Painel de azulejos único por loja: o mesmo endereço gera sempre o mesmo desenho. */
const SHAPES = [
  "M0 0a10 10 0 0 1 10 10H0z", // quarto
  "M0 0h10a5 5 0 0 1-10 0z", // meia-lua no topo
  "M5 1a4 4 0 1 1 0 8 4 4 0 1 1 0-8z", // círculo
  "M0 10L10 0v10z", // triângulo
  "M0 0a5 5 0 0 1 0 10zM10 0a5 5 0 0 0 0 10z", // duas meias-luas
  "M5 0q0 5 5 5-5 0-5 5 0-5-5-5 5 0 5-5z", // estrela
] as const;
const PAIRS = [
  ["var(--store)", "var(--manga)"], ["var(--louca)", "var(--store)"], ["var(--manga)", "var(--store-deep)"],
  ["var(--store-deep)", "var(--louca)"], ["var(--folha)", "var(--louca)"], ["var(--store-soft)", "var(--store-deep)"],
] as const;

/** Gerador pseudoaleatório pequeno e repetível (mesmo resultado no servidor e no navegador). */
function random(seed: string) {
  let h = 2166136261;
  for (const c of seed) h = Math.imul(h ^ c.charCodeAt(0), 16777619);
  return () => {
    h = Math.imul(h ^ (h >>> 15), 2246822507);
    h = Math.imul(h ^ (h >>> 13), 3266489909);
    return ((h ^= h >>> 16) >>> 0) / 4294967296;
  };
}

export function StoreArt({ seed, cols, rows, className }: { seed: string; cols: number; rows: number; className?: string }) {
  const next = random(seed);
  const pick = <T,>(list: readonly T[]) => list[Math.floor(next() * list.length)] as T;
  return (
    <svg className={className} viewBox={`0 0 ${cols * 10} ${rows * 10}`} preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      {Array.from({ length: cols * rows }, (_, i) => {
        const [bg, fg] = pick(PAIRS);
        const turn = Math.floor(next() * 4) * 90;
        return (
          <g key={i} transform={`translate(${(i % cols) * 10} ${Math.floor(i / cols) * 10})`}>
            <g className="tile" style={{ "--i": (i % cols) + Math.floor(i / cols) } as React.CSSProperties}>
              <path fill={bg} d="M0 0h10.1v10.1H0z" />
              <path fill={fg} d={pick(SHAPES)} transform={`rotate(${turn} 5 5)`} />
            </g>
          </g>
        );
      })}
    </svg>
  );
}
