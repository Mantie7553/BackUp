import type { Pegs } from '../game/board';
import { trackLength, doorstepOf } from '../game/board';
import { SIZE, spaceXY, homeXY, pegXY, spaceRadius, spacing } from './boardLayout';

type Props = {
  pegs: Pegs;
  numPlayers: number;
  colors: string[];
  owner: number;
  moveablePegs: number[];
  targets: { x: number; y: number; moveIndex: number }[];
  onPegClick: (peg: number) => void;
  onTargetClick: (moveIndex: number) => void;
  selectedPeg: number | null;
};

const HOLE_FILL = 'rgba(0,0,0,0.45)';
const HOLE_RIM = 'rgba(255,255,255,0.6)';

export function BoardSvg({
  pegs,
  numPlayers: n,
  colors,
  owner,
  moveablePegs,
  targets,
  onPegClick,
  onTargetClick,
  selectedPeg,
}: Props) {
  const r = spaceRadius(n);
  // Invisible tap area: as wide as possible without overlapping a neighbouring space.
  const hitR = spacing(n) * 0.5;
  const players = Array.from({ length: n }, (_, p) => p);
  const spaces = Array.from({ length: trackLength(n) }, (_, abs) => abs);

  return (
    <svg viewBox={`0 0 ${SIZE} ${SIZE}`}>
      <defs>
        <filter id="shadow" x="-50%" y="-50%" width="200%" height="200%">
          <feDropShadow dx="0" dy="2" stdDeviation="3" floodColor="#000" floodOpacity="0.8" />
        </filter>
        {/* highlight + edge shading, layered over any peg color */}
        <radialGradient id="shine" cx="35%" cy="30%" r="70%">
          <stop offset="0" stopColor="#fff" stopOpacity="0.85" />
          <stop offset="0.35" stopColor="#fff" stopOpacity="0" />
          <stop offset="1" stopColor="#000" stopOpacity="0.35" />
        </radialGradient>
      </defs>

      {/* track holes */}
      {spaces.map((abs) => {
        const { x, y } = spaceXY(abs, n);
        const doorstepOwner = players.find((p) => doorstepOf(p) === abs);
        const isDoorstep = doorstepOwner !== undefined;
        return (
          <circle
            key={`s${abs}`}
            cx={x}
            cy={y}
            r={r}
            fill={HOLE_FILL}
            stroke={isDoorstep ? colors[doorstepOwner] : HOLE_RIM}
            strokeWidth={isDoorstep ? 6 : 2.5}
          />
        );
      })}

      {/* home lane holes */}
      {players.flatMap((p) =>
        [0, 1, 2, 3, 4].map((slot) => {
          const { x, y } = homeXY(p, slot, n);
          return (
            <circle
              key={`h${p}-${slot}`}
              cx={x}
              cy={y}
              r={r}
              fill={HOLE_FILL}
              stroke={colors[p]}
              strokeWidth={4}
            />
          );
        }),
      )}

      {/* pegs (drawn after the holes so they sit on top) */}
      {players.flatMap((p) =>
        pegs[String(p)].map((pos, i) => {
          const movable = p === owner && moveablePegs.includes(i);
          const isSelected = movable && i === selectedPeg;
          const dimmed = movable && selectedPeg !== null && !isSelected;
          const { x, y } = pegXY(p, i, pos, n);

          const stroke = isSelected ? 'gold' : movable ? 'rgba(212,169,58,0.9)' : 'rgba(0,0,0,0.6)';
          const width = isSelected ? 7 : dimmed ? 2 : movable ? 4 : 1.5;

          return (
            <g
              key={`p${p}-${i}`}
              filter="url(#shadow)"
              style={{ cursor: movable ? 'pointer' : 'default' }}
              onClick={movable ? () => onPegClick(i) : undefined}
            >
              <circle
                cx={x}
                cy={y}
                r={r * 0.85}
                fill={colors[p]}
                stroke={stroke}
                strokeWidth={width}
              />
              <circle cx={x} cy={y} r={r * 0.85} fill="url(#shine)" pointerEvents="none" />
              {movable && <circle cx={x} cy={y} r={hitR} fill="transparent" />}
            </g>
          );
        }),
      )}

      {/* move targets (last, so they catch clicks over pegs) */}
      {targets.map((t) => (
        <g
          key={`t${t.moveIndex}`}
          style={{ cursor: 'pointer' }}
          onClick={() => onTargetClick(t.moveIndex)}
        >
          <circle cx={t.x} cy={t.y} r={r} fill="gold" fillOpacity={0.5} />
          <circle cx={t.x} cy={t.y} r={hitR} fill="transparent" />
        </g>
      ))}
    </svg>
  );
}
