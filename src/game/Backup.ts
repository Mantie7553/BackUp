import type { Game } from 'boardgame.io';
import { INVALID_MOVE } from 'boardgame.io/core';
import { SUITS, RANKS, type Card } from './cards';
import {
  applyMove,
  legalMoves,
  partnerOf,
  pegOwnerFor,
  teamFinished,
  type BoardState,
  type PegPos,
} from './board';

type Hands = Record<string, Card[]>;
type Random = Parameters<NonNullable<Game<BackupState>['setup']>>[0]['random'];

export interface BackupState extends BoardState {
  hands: Hands;
  deck: Card[];
  dealNumber: number;
  dealer: string;
  handCounts?: Record<string, number>;
  deckCount?: number;
}

const DEAL_SIZES = [5, 5, 4, 4, 4, 5] as const;

export const Backup: Game<BackupState> = {
  name: 'backup',
  setup: ({ ctx, random }, setupData) => {
    const pCount = ctx.numPlayers;
    const deck = random.Shuffle(buildDeck(pCount));
    const G: BackupState = {
      deck,
      hands: {},
      pegs: {},
      dealNumber: 0,
      dealer: '0',
      options: {
        swapable: false,
        ...setupData,
      },
    };
    resetPegs(G, pCount);
    dealCards(G, pCount);
    return G;
  },
  moves: {
    playCard: ({ G, ctx, playerID }, cardIndex: number, moveIndex: number) => {
      const owner = pegOwnerFor(G, Number(playerID), ctx.numPlayers);
      const hand = G.hands[playerID];
      const card = hand[cardIndex];
      if (!card) return INVALID_MOVE;
      const move = legalMoves(G, owner, card, ctx.numPlayers)[moveIndex];
      if (!move) return INVALID_MOVE;
      applyMove(G, owner, move, ctx.numPlayers);
      hand.splice(cardIndex, 1);
    },
    fold: ({ G, ctx, playerID }) => {
      const owner = pegOwnerFor(G, Number(playerID), ctx.numPlayers);
      const hand = G.hands[playerID];
      const canPlay = hand.some((card) => legalMoves(G, owner, card, ctx.numPlayers).length > 0);
      if (canPlay) return INVALID_MOVE;
      G.hands[playerID] = [];
    },
  },
  turn: {
    minMoves: 1,
    maxMoves: 1,
    order: {
      first: ({ G, ctx }) => (Number(G.dealer) + 1) % ctx.numPlayers,
      next: ({ G, ctx }) => {
        for (let i = 1; i <= ctx.numPlayers; i++) {
          const pos = (ctx.playOrderPos + i) % ctx.numPlayers;
          if (G.hands[ctx.playOrder[pos]].length > 0) return pos;
        }
      },
    },
    onEnd: ({ G, ctx, random }) => {
      const allEmpty = Object.values(G.hands).every((hand) => hand.length === 0);
      if (allEmpty) {
        if (G.dealNumber === DEAL_SIZES.length) newDealer(G, random, ctx.numPlayers);
        dealCards(G, ctx.numPlayers);
      }
    },
  },
  playerView: ({ G, playerID }) => {
    const hands: Hands = {};
    const handCounts: Record<string, number> = {};

    for (const [id, cards] of Object.entries(G.hands)) {
      handCounts[id] = cards.length;
      hands[id] = id === playerID ? cards : [];
    }
    return { ...G, hands, handCounts, deck: [], deckCount: G.deck.length };
  },
  endIf: ({ G, ctx }) => {
    for (let p = 0; p < ctx.numPlayers; p++) {
      if (teamFinished(G, p, ctx.numPlayers)) {
        return { winner: [String(p), String(partnerOf(p, ctx.numPlayers))] };
      }
    }
  },
};

function buildDeck(numPlayers: number): Card[] {
  const numDecks = numPlayers === 6 ? 3 : 2;
  const cards: Card[] = [];
  for (let d = 0; d < numDecks; d++) {
    for (const suit of SUITS) {
      for (const rank of RANKS) {
        cards.push({
          id: `${d}-${suit}-${rank}`,
          rank: rank,
          suit: suit,
        });
      }
    }
    cards.push(
      { id: `${d}-joker1`, rank: 'Joker', suit: null },
      { id: `${d}-joker2`, rank: 'Joker', suit: null },
    );
  }
  return cards;
}

function dealCards(gameState: BackupState, numPlayers: number) {
  if (gameState.dealNumber >= DEAL_SIZES.length) {
    throw new Error(`dealCards called past the end of pass (deal number ${gameState.dealNumber})`);
  }
  const handSize = DEAL_SIZES[gameState.dealNumber];
  for (let i = 0; i < numPlayers; i++) {
    gameState.hands[String(i)] = gameState.deck.splice(0, handSize);
  }
  gameState.dealNumber++;
}

function newDealer(gameState: BackupState, random: Random, numPlayers: number) {
  gameState.dealNumber = 0;
  gameState.dealer = String((Number(gameState.dealer) + 1) % numPlayers);
  gameState.deck = random.Shuffle(buildDeck(numPlayers));
}

function resetPegs(gameState: BackupState, numPlayers: number) {
  for (let p = 0; p < numPlayers; p++) {
    gameState.pegs[String(p)] = Array.from({ length: 5 }, (): PegPos => ({ zone: 'reserve' }));
  }
}
