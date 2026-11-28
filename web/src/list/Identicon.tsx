const GRID = 6;
const HALF = GRID / 2;
const PITCH = 6;
const OFFSET = 6;
const CELL = 5;
const BOX = 48;

function fnv1a(text: string): number {
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

function generator(seed: number): () => number {
  let state = seed || 0x9e3779b9;
  return () => {
    state ^= state << 13;
    state ^= state >>> 17;
    state ^= state << 5;
    state >>>= 0;
    return state;
  };
}

function identiconCells(id: string): boolean[][] {
  const seed = fnv1a(id);
  const next = generator(seed);
  const half = Array.from({ length: GRID * HALF }, (_, cell) => ({ cell, rank: next() }));
  const lit = 8 + (seed % 3);
  const on = new Set(
    half
      .sort((a, b) => a.rank - b.rank)
      .slice(0, lit)
      .map((entry) => entry.cell),
  );
  return Array.from({ length: GRID }, (_, row) =>
    Array.from({ length: GRID }, (_, column) => on.has(row * HALF + (column < HALF ? column : GRID - 1 - column))),
  );
}

export function Identicon({ id }: { id: string }) {
  const cells = identiconCells(id);
  return (
    <svg className="identicon" viewBox={`0 0 ${BOX} ${BOX}`} aria-hidden="true" shapeRendering="crispEdges">
      {cells.flatMap((row, y) =>
        row.map((on, x) => (on ? <rect key={`${x}-${y}`} x={OFFSET + x * PITCH} y={OFFSET + y * PITCH} width={CELL} height={CELL} /> : null)),
      )}
    </svg>
  );
}
