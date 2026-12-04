import { it, expect } from 'vitest';
import { Client } from 'boardgame.io/client';
import { Backup } from './Backup';
import { legalMoves, pegOwnerFor } from './board';

it('plays many random turns without getting stuck', () => {
  for (const numPlayers of [4, 6]) {
    const c = Client({ game: Backup, numPlayers });
    c.start();
    let passes = 0,
      lastDealer = c.getState()!.G.dealer;
    for (let t = 0; t < 3000; t++) {
      if (c.getState()!.ctx.gameover) break;
      // playerView hides other hands, so view the game as whoever's turn it is.
      const me = c.getState()!.ctx.currentPlayer;
      c.updatePlayerID(me);
      const { G } = c.getState()!;
      expect(G.hands[me].length).toBeGreaterThan(0);
      const owner = pegOwnerFor(G, Number(me), numPlayers);
      let played = false;
      for (let ci = 0; ci < G.hands[me].length && !played; ci++) {
        const ms = legalMoves(G, owner, G.hands[me][ci], numPlayers);
        if (ms.length) {
          c.moves.playCard(ci, Math.floor(Math.random() * ms.length));
          played = true;
        }
      }
      if (!played) c.moves.fold();
      const after = c.getState()!;
      if (after.G.dealer !== lastDealer) {
        passes++;
        lastDealer = after.G.dealer;
      }
    }
    console.log(
      numPlayers,
      'players, passes completed:',
      passes,
      'dealNumber',
      c.getState()!.G.dealNumber,
    );
    expect(passes).toBeGreaterThan(2);
  }
});
