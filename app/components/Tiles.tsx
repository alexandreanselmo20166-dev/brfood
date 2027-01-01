const C = "var(--cobalto)", F = "var(--folha)", M = "var(--manga)", L = "var(--louca)";
// [fundo, quarto de círculo, giro]
const TILES = [
  [F, M, 0], [L, C, 90], [C, L, 180], [M, F, 90], [L, C, 270], [F, L, 0],
  [C, M, 90], [L, F, 180], [M, L, 270], [C, L, 0], [L, M, 90], [F, C, 180],
] as const;

export function Tiles() {
  return (
    <div className="tiles" aria-hidden="true">
      {TILES.map(([bg, fg, turn], i) => (
        <svg key={i} viewBox="0 0 10 10" style={{ "--i": i } as React.CSSProperties}>
          <path fill={bg} d="M0 0h10v10H0z" />
          <path fill={fg} d="M0 0a10 10 0 0 1 10 10H0z" transform={`rotate(${turn} 5 5)`} />
        </svg>
      ))}
    </div>
  );
}
