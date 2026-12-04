import { CARD_EFFECTS, type Card } from './cards';

export type PegPos =
  { zone: 'reserve' } | { zone: 'track'; progress: number } | { zone: 'home'; slot: number };

export type PathResult =
  { ok: true; path: BoardPos[]; end: BoardPos } | { ok: false; reason: string };

type walkProps = {
  player: number;
  start: PegPos;
  steps: number;
  direction: 1 | -1;
  numPlayers: number;
};

export type Move =
  | { type: 'advance'; peg: number; to: BoardPos; bump: Occupant | null }
  | { type: 'enter'; peg: number; bump: Occupant | null }
  | { type: 'swap'; peg: number; targetPlayer: number; targetPeg: number }
  | { type: 'joker'; peg: number; targetPlayer: number; targetPeg: number };

type CheckResult = { ok: true; bump: Occupant | null } | { ok: false; reason: string };

export interface GameOptions {
  swapable: boolean;
}
export interface BoardState {
  pegs: Pegs;
  options: GameOptions;
}

type Occupant = { player: number; peg: number };
export type BoardPos = Exclude<PegPos, { zone: 'reserve' }>;
export type Pegs = Record<string, PegPos[]>;

export const ARM_SIDE = 6; // track spaces down each side of an arm, tip corner included
export const CONNECTOR = 4; // track spaces between neighbouring arms
// home entry (tip middle) + far side of this arm + gap + near side of the next arm
const SEGMENT_LENGTH = 1 + 2 * ARM_SIDE + CONNECTOR; // 17
export const trackLength = (numPlayers: number) => SEGMENT_LENGTH * numPlayers;
export const doorstepOf = (p: number) => p * SEGMENT_LENGTH;

export const partnerOf = (p: number, n: number) => (p + n / 2) % n;
export const teamOf = (p: number, n: number) => p % (n / 2);
export const mod = (a: number, n: number) => ((a % n) + n) % n;

export function toAbsolute(player: number, progress: number, numPlayers: number): number {
  return mod(doorstepOf(player) + progress, trackLength(numPlayers));
}

export function toRelative(player: number, absolute: number, numPlayers: number): number {
  return mod(absolute - doorstepOf(player), trackLength(numPlayers));
}

export function walk(props: walkProps): PathResult {
  let current: PegPos = props.start;
  const path: BoardPos[] = [];
  for (let i = 0; i < props.steps; i++) {
    const next = step(current, props.direction, props.numPlayers);
    if (next === null) return { ok: false, reason: 'blocked' };
    path.push(next);
    current = next;
  }
  return { ok: true, path, end: path[path.length - 1] };
}

function step(pos: PegPos, direction: 1 | -1, numPlayers: number): BoardPos | null {
  switch (pos.zone) {
    case 'track': {
      const len = trackLength(numPlayers);
      if (direction === 1 && pos.progress === len - 1) {
        return { zone: 'home', slot: 0 };
      }
      return { zone: 'track', progress: mod(pos.progress + direction, len) };
    }
    case 'home': {
      const len = trackLength(numPlayers);
      if (direction === 1 && pos.slot === 4) return null;
      if (direction === -1 && pos.slot === 0) {
        return { zone: 'track', progress: len - 1 };
      }
      return { zone: 'home', slot: pos.slot + direction };
    }
    case 'reserve':
      return null;
  }
}

function occupantAt(pegs: Pegs, absolute: number, numPlayers: number): Occupant | null {
  for (const [id, list] of Object.entries(pegs)) {
    const player = Number(id);
    for (let peg = 0; peg < list.length; peg++) {
      const pos = list[peg];
      if (pos.zone === 'track' && toAbsolute(player, pos.progress, numPlayers) === absolute) {
        return { player, peg };
      }
    }
  }
  return null;
}

function checkPath(pegs: Pegs, player: number, path: BoardPos[], numPlayers: number): CheckResult {
  for (let i = 0; i < path.length; i++) {
    const pos = path[i];
    const isLast = i === path.length - 1;

    if (pos.zone === 'home') {
      const mine = pegs[String(player)];
      if (mine.some((p) => p.zone === 'home' && p.slot === pos.slot))
        return { ok: false, reason: 'blocked by own peg' };
      continue;
    }

    const who = occupantAt(pegs, toAbsolute(player, pos.progress, numPlayers), numPlayers);
    if (who === null) continue;

    const friendly = who.player === player || who.player === partnerOf(player, numPlayers);
    if (friendly) return { ok: false, reason: 'blocked by own or partner peg' };

    if (isLast) return { ok: true, bump: who };
  }

  return { ok: true, bump: null };
}

function movesForPeg(
  G: BoardState,
  player: number,
  pegIndex: number,
  card: Card,
  numPlayers: number,
): Move[] {
  const pos = G.pegs[String(player)][pegIndex];
  const moves: Move[] = [];

  for (const effect of CARD_EFFECTS[card.rank]) {
    switch (effect.kind) {
      case 'forward':
      case 'backward': {
        if (pos.zone === 'reserve') continue;
        const direction = effect.kind === 'backward' ? -1 : 1;
        const canMove = walk({ player, start: pos, steps: effect.n, direction, numPlayers });
        if (!canMove.ok) continue;
        const canPath = checkPath(G.pegs, player, canMove.path, numPlayers);
        if (!canPath.ok) continue;
        moves.push({ type: 'advance', peg: pegIndex, to: canMove.end, bump: canPath.bump });
        break;
      }
      case 'enter': {
        if (pos.zone !== 'reserve') continue;
        const canPath = checkPath(G.pegs, player, [{ zone: 'track', progress: 0 }], numPlayers);
        if (!canPath.ok) continue;
        moves.push({ type: 'enter', peg: pegIndex, bump: canPath.bump });
        break;
      }
      case 'swap': {
        if (pos.zone !== 'track') continue;
        for (const [id, list] of Object.entries(G.pegs)) {
          if (Number(id) === player) continue;
          const otherPlayer = Number(id);
          if (!G.options.swapable && partnerOf(player, numPlayers) === otherPlayer) continue;
          for (let peg = 0; peg < list.length; peg++) {
            const target = list[peg];
            if (target.zone === 'track') {
              moves.push({
                type: 'swap',
                peg: pegIndex,
                targetPlayer: otherPlayer,
                targetPeg: peg,
              });
            }
          }
        }
        break;
      }
      case 'joker': {
        if (pos.zone !== 'reserve') continue;
        for (const [id, list] of Object.entries(G.pegs)) {
          const otherPlayer = Number(id);
          if (otherPlayer === player || otherPlayer === partnerOf(player, numPlayers)) continue;
          for (let peg = 0; peg < list.length; peg++) {
            const target = list[peg];
            if (target.zone === 'track') {
              moves.push({
                type: 'joker',
                peg: pegIndex,
                targetPlayer: otherPlayer,
                targetPeg: peg,
              });
            }
          }
        }
        break;
      }
    }
  }
  return moves;
}

export function legalMoves(G: BoardState, player: number, card: Card, numPlayers: number): Move[] {
  return G.pegs[String(player)].flatMap((_, i) => movesForPeg(G, player, i, card, numPlayers));
}

function progressOf(pos: PegPos): number {
  if (pos.zone !== 'track') throw new Error(`expected track peg, got ${pos.zone}`);
  return pos.progress;
}

function sendToReserve(G: BoardState, occupant: Occupant) {
  G.pegs[String(occupant.player)][occupant.peg] = { zone: 'reserve' };
}

export function applyMove(G: BoardState, player: number, move: Move, numPlayers: number) {
  const mine = G.pegs[String(player)];

  switch (move.type) {
    case 'advance': {
      if (move.bump) sendToReserve(G, move.bump);
      mine[move.peg] = move.to;
      break;
    }
    case 'enter': {
      if (move.bump) sendToReserve(G, move.bump);
      mine[move.peg] = { zone: 'track', progress: 0 };
      break;
    }
    case 'swap': {
      const targetPeg = G.pegs[String(move.targetPlayer)][move.targetPeg];
      const pAbsolute = toAbsolute(player, progressOf(mine[move.peg]), numPlayers);
      const oAbsolute = toAbsolute(move.targetPlayer, progressOf(targetPeg), numPlayers);
      mine[move.peg] = { zone: 'track', progress: toRelative(player, oAbsolute, numPlayers) };
      G.pegs[String(move.targetPlayer)][move.targetPeg] = {
        zone: 'track',
        progress: toRelative(move.targetPlayer, pAbsolute, numPlayers),
      };
      break;
    }
    case 'joker': {
      const target = toAbsolute(
        move.targetPlayer,
        progressOf(G.pegs[String(move.targetPlayer)][move.targetPeg]),
        numPlayers,
      );
      mine[move.peg] = { zone: 'track', progress: toRelative(player, target, numPlayers) };
      sendToReserve(G, { player: move.targetPlayer, peg: move.targetPeg });
      break;
    }
  }
}

const allHome = (G: BoardState, player: number) =>
  G.pegs[String(player)].every((peg) => peg.zone === 'home');

export function pegOwnerFor(G: BoardState, player: number, numPlayers: number): number {
  if (allHome(G, player)) return partnerOf(player, numPlayers);
  return player;
}

export function teamFinished(G: BoardState, player: number, numPlayers: number): boolean {
  const partner = partnerOf(player, numPlayers);
  if (allHome(G, player) && allHome(G, partner)) return true;
  return false;
}
