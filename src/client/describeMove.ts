import type { Move, PegPos } from '../game/board';

// Text descriptions of moves (not used by the board yet).
function describePos(pos: PegPos): string {
  switch (pos.zone) {
    case 'reserve':
      return 'reserve';
    case 'track':
      return `space ${pos.progress}`;
    case 'home':
      return `home ${pos.slot + 1}`;
  }
}

export function describeMove(move: Move): string {
  switch (move.type) {
    case 'advance': {
      const bump = move.bump ? ` (bumps P${move.bump.player})` : '';
      return `Peg ${move.peg + 1} → ${describePos(move.to)}${bump}`;
    }
    case 'enter': {
      const bump = move.bump ? ` (bumps P${move.bump.player})` : '';
      return `Peg ${move.peg + 1} out onto doorstep${bump}`;
    }
    case 'swap':
      return `Swap peg ${move.peg + 1} with P${move.targetPlayer}'s peg ${move.targetPeg + 1}`;
    case 'joker':
      return `Peg ${move.peg + 1} replaces P${move.targetPlayer}'s peg ${move.targetPeg + 1}`;
  }
}
