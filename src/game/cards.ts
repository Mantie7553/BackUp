export const SUITS = ['hearts', 'diamonds', 'clubs', 'spades'] as const;
export const RANKS = ['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'] as const;

export type Suit = (typeof SUITS)[number];
export type Rank = (typeof RANKS)[number] | 'Joker';

export type Effect =
  | { kind: 'forward'; n: number }
  | { kind: 'backward'; n: number }
  | { kind: 'enter' }
  | { kind: 'swap' }
  | { kind: 'joker' };

export const CARD_EFFECTS: Record<Rank, Effect[]> = {
  A: [{ kind: 'forward', n: 1 }, { kind: 'enter' }],
  '2': [{ kind: 'forward', n: 2 }],
  '3': [{ kind: 'backward', n: 3 }],
  '4': [{ kind: 'forward', n: 4 }],
  '5': [{ kind: 'forward', n: 5 }],
  '6': [{ kind: 'forward', n: 6 }],
  '7': [{ kind: 'forward', n: 7 }],
  '8': [{ kind: 'forward', n: 8 }],
  '9': [{ kind: 'forward', n: 9 }],
  '10': [{ kind: 'forward', n: 10 }],
  J: [{ kind: 'swap' }],
  Q: [{ kind: 'forward', n: 12 }],
  K: [{ kind: 'enter' }],
  Joker: [{ kind: 'joker' }],
};

export interface Card {
  id: string;
  rank: Rank;
  suit: Suit | null;
}
