import { describe, it, expect } from 'vitest';
import {
  toAbsolute,
  toRelative,
  trackLength,
  walk,
  legalMoves,
  applyMove,
  type PegPos,
  type BoardState,
} from './board';
import type { Card, Rank } from './cards';

// ---------- helpers ----------

const N = 4; // 4-player board unless a test says otherwise
const LEN = trackLength(N); // 68

const reserve = (): PegPos => ({ zone: 'reserve' });
const track = (progress: number): PegPos => ({ zone: 'track', progress });
const home = (slot: number): PegPos => ({ zone: 'home', slot });

const card = (rank: Rank): Card => ({ id: `test-${rank}`, rank, suit: null });

// Put a player's peg at an ABSOLUTE board space (easier to reason about than progress)
const at = (player: number, absolute: number, numPlayers = N): PegPos =>
  track(toRelative(player, absolute, numPlayers));

// Build a board. Any player or peg not given is in reserve.
function board(
  given: Partial<Record<number, PegPos[]>>,
  options = { swapable: false },
  numPlayers = N,
): BoardState {
  const pegs: Record<string, PegPos[]> = {};
  for (let p = 0; p < numPlayers; p++) {
    const list = [...(given[p] ?? [])];
    while (list.length < 5) list.push(reserve());
    pegs[String(p)] = list;
  }
  return { pegs, options };
}

// Absolute space of a player's peg (fails the test if it isn't on the track)
function absOf(G: BoardState, player: number, peg: number, numPlayers = N): number {
  const pos = G.pegs[String(player)][peg];
  if (pos.zone !== 'track') throw new Error(`peg ${player}/${peg} is in ${pos.zone}`);
  return toAbsolute(player, pos.progress, numPlayers);
}

// ---------- coordinates ----------

describe('toAbsolute / toRelative', () => {
  it('maps doorsteps to the start of each segment', () => {
    expect(toAbsolute(0, 0, N)).toBe(0);
    expect(toAbsolute(1, 0, N)).toBe(17);
    expect(toAbsolute(3, 0, N)).toBe(51);
  });

  it('wraps around the end of the track', () => {
    expect(toAbsolute(3, 50, N)).toBe(33);
  });

  it('handles spaces behind a player doorstep', () => {
    expect(toRelative(1, 10, N)).toBe(LEN - 7);
  });

  it('round-trips every player and every space, 4 and 6 players', () => {
    for (const n of [4, 6]) {
      for (let p = 0; p < n; p++) {
        for (let x = 0; x < trackLength(n); x++) {
          expect(toRelative(p, toAbsolute(p, x, n), n)).toBe(x);
        }
      }
    }
  });
});

// ---------- walk (geometry only, ignores other pegs) ----------

describe('walk', () => {
  const go = (start: PegPos, steps: number, direction: 1 | -1, numPlayers = N) =>
    walk({ player: 0, start, steps, direction, numPlayers });

  it('moves forward on the track', () => {
    const r = go(track(0), 5, 1);
    expect(r.ok && r.end).toEqual(track(5));
    expect(r.ok && r.path.length).toBe(5);
  });

  it('turns into home at the entry', () => {
    const r = go(track(LEN - 2), 3, 1);
    expect(r.ok && r.path).toEqual([track(LEN - 1), home(0), home(1)]);
  });

  it('can reach the last home slot exactly', () => {
    expect(go(track(LEN - 2), 6, 1)).toMatchObject({ ok: true, end: home(4) });
  });

  it('fails when overshooting home', () => {
    expect(go(track(LEN - 2), 7, 1).ok).toBe(false);
  });

  it('backs up behind the doorstep', () => {
    expect(go(track(0), 3, -1)).toMatchObject({ ok: true, end: track(LEN - 3) });
  });

  it('backs up behind the doorstep on a 6-player board', () => {
    expect(go(track(0), 3, -1, 6)).toMatchObject({ ok: true, end: track(trackLength(6) - 3) });
  });

  it('backs out of home onto the track', () => {
    expect(go(home(0), 2, -1)).toMatchObject({ ok: true, end: track(LEN - 2) });
  });

  it('cannot walk from reserve', () => {
    expect(go(reserve(), 1, 1).ok).toBe(false);
  });
});

// ---------- legalMoves: movement cards ----------

describe('legalMoves: moving', () => {
  it('a 5 moves a lone track peg 5 spaces', () => {
    const G = board({ 0: [track(10)] });
    const moves = legalMoves(G, 0, card('5'), N);
    expect(moves).toEqual([{ type: 'advance', peg: 0, to: track(15), bump: null }]);
  });

  it('cannot pass your own peg', () => {
    const G = board({ 0: [track(10), track(12)] });
    const moves = legalMoves(G, 0, card('5'), N);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ peg: 1, to: track(17) });
  });

  it('cannot land on your own peg', () => {
    const G = board({ 0: [track(10), track(15)] });
    const moves = legalMoves(G, 0, card('5'), N);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ peg: 1 });
  });

  it('cannot pass your partner', () => {
    // player 2 is player 0's partner
    const G = board({ 0: [track(10)], 2: [at(2, 12)] });
    expect(legalMoves(G, 0, card('5'), N)).toHaveLength(0);
  });

  it('can pass an enemy without bumping it', () => {
    const G = board({ 0: [track(10)], 1: [at(1, 12)] });
    const moves = legalMoves(G, 0, card('5'), N);
    expect(moves).toEqual([{ type: 'advance', peg: 0, to: track(15), bump: null }]);
  });

  it('landing on an enemy bumps it', () => {
    const G = board({ 0: [track(10)], 1: [at(1, 15)] });
    const moves = legalMoves(G, 0, card('5'), N);
    expect(moves).toHaveLength(1);
    expect(moves[0]).toMatchObject({ bump: { player: 1, peg: 0 } });
  });

  it('a 3 backs up behind the doorstep', () => {
    const G = board({ 0: [track(0)] });
    expect(legalMoves(G, 0, card('3'), N)).toEqual([
      { type: 'advance', peg: 0, to: track(LEN - 3), bump: null },
    ]);
  });

  it('cannot overshoot home', () => {
    const G = board({ 0: [track(LEN - 2)] });
    expect(legalMoves(G, 0, card('Q'), N)).toHaveLength(0);
  });

  it('cannot jump your own peg in home', () => {
    // peg 0 sits in home slot 1; peg 1 would need to pass it
    const G = board({ 0: [home(1), track(LEN - 2)] });
    expect(legalMoves(G, 0, card('4'), N)).toHaveLength(0);
  });

  it('can move into an open home slot behind your own peg', () => {
    const G = board({ 0: [home(1), track(LEN - 2)] });
    const moves = legalMoves(G, 0, card('2'), N);
    expect(moves).toContainEqual({ type: 'advance', peg: 1, to: home(0), bump: null });
  });
});

// ---------- legalMoves: entering ----------

describe('legalMoves: entering', () => {
  it('a K gives one enter option per reserve peg', () => {
    const G = board({});
    const moves = legalMoves(G, 0, card('K'), N);
    expect(moves).toHaveLength(5);
    expect(moves.every((m) => m.type === 'enter')).toBe(true);
  });

  it('a K is blocked when your own peg is on your doorstep', () => {
    const G = board({ 0: [track(0)] });
    expect(legalMoves(G, 0, card('K'), N)).toHaveLength(0);
  });

  it('a K is blocked when your partner is on your doorstep', () => {
    const G = board({ 2: [at(2, 0)] });
    expect(legalMoves(G, 0, card('K'), N)).toHaveLength(0);
  });

  it('a K stomps an enemy on your doorstep', () => {
    const G = board({ 3: [at(3, 0)] });
    const moves = legalMoves(G, 0, card('K'), N);
    expect(moves).toHaveLength(5);
    expect(moves[0]).toMatchObject({ type: 'enter', bump: { player: 3, peg: 0 } });
  });

  it('an A can either move 1 or enter', () => {
    const G = board({ 0: [track(10)] });
    const moves = legalMoves(G, 0, card('A'), N);
    expect(moves.filter((m) => m.type === 'advance')).toHaveLength(1);
    expect(moves.filter((m) => m.type === 'enter')).toHaveLength(4);
  });
});

// ---------- legalMoves: jack and joker ----------

describe('legalMoves: jack', () => {
  const G0 = () => board({ 0: [track(10)], 1: [at(1, 30)], 2: [at(2, 40)] });

  it('swaps only with enemies when the option is off', () => {
    const moves = legalMoves(G0(), 0, card('J'), N);
    expect(moves).toEqual([{ type: 'swap', peg: 0, targetPlayer: 1, targetPeg: 0 }]);
  });

  it('can also swap with a partner when the option is on', () => {
    const G = G0();
    G.options.swapable = true;
    expect(legalMoves(G, 0, card('J'), N)).toHaveLength(2);
  });

  it('needs one of your pegs on the track', () => {
    const G = board({ 1: [at(1, 30)] });
    expect(legalMoves(G, 0, card('J'), N)).toHaveLength(0);
  });

  it('ignores enemy pegs in reserve or home', () => {
    const G = board({ 0: [track(10)], 1: [home(0)] });
    expect(legalMoves(G, 0, card('J'), N)).toHaveLength(0);
  });
});

describe('legalMoves: joker', () => {
  it('one option per reserve peg per enemy on the track', () => {
    const G = board({ 1: [at(1, 30)] });
    const moves = legalMoves(G, 0, card('Joker'), N);
    expect(moves).toHaveLength(5);
    expect(moves.every((m) => m.type === 'joker')).toBe(true);
  });

  it('never targets a partner', () => {
    const G = board({ 2: [at(2, 30)] });
    expect(legalMoves(G, 0, card('Joker'), N)).toHaveLength(0);
  });

  it('needs a peg in reserve', () => {
    const G = board({
      0: [track(1), track(2), track(3), track(4), track(5)],
      1: [at(1, 30)],
    });
    expect(legalMoves(G, 0, card('Joker'), N)).toHaveLength(0);
  });
});

// ---------- applyMove ----------

describe('applyMove', () => {
  it('advance moves the peg and bumps the enemy', () => {
    const G = board({ 0: [track(10)], 1: [at(1, 15)] });
    const [move] = legalMoves(G, 0, card('5'), N);
    applyMove(G, 0, move, N);
    expect(G.pegs['0'][0]).toEqual(track(15));
    expect(G.pegs['1'][0]).toEqual(reserve());
  });

  it('enter puts the peg on the doorstep and stomps the enemy', () => {
    const G = board({ 3: [at(3, 0)] });
    const [move] = legalMoves(G, 0, card('K'), N);
    applyMove(G, 0, move, N);
    expect(G.pegs['0'][0]).toEqual(track(0));
    expect(G.pegs['3'][0]).toEqual(reserve());
  });

  it('swap exchanges board spaces between two players', () => {
    const G = board({ 0: [track(10)], 1: [at(1, 40)] });
    const [move] = legalMoves(G, 0, card('J'), N);
    applyMove(G, 0, move, N);
    expect(absOf(G, 0, 0)).toBe(40);
    expect(absOf(G, 1, 0)).toBe(10);
  });

  it('swap works across the wrap point on a 6-player board', () => {
    const G = board({ 0: [track(85)], 4: [at(4, 3, 6)] }, { swapable: false }, 6);
    const [move] = legalMoves(G, 0, card('J'), 6);
    applyMove(G, 0, move, 6);
    expect(absOf(G, 0, 0, 6)).toBe(3);
    expect(absOf(G, 4, 0, 6)).toBe(85);
  });

  it('joker takes the enemy space and sends them to reserve', () => {
    const G = board({ 1: [at(1, 40)] });
    const [move] = legalMoves(G, 0, card('Joker'), N);
    applyMove(G, 0, move, N);
    expect(absOf(G, 0, 0)).toBe(40);
    expect(G.pegs['1'][0]).toEqual(reserve());
  });
});
