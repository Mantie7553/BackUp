import { BoardSvg } from './BoardSvg';
import type { BoardProps } from 'boardgame.io/react';
import { useState } from 'react';
import type { BackupState } from '../game/Backup';
import { legalMoves, partnerOf, pegOwnerFor, type Move } from '../game/board';
import { doorstepXY, pegXY, playerColor, type Point } from './boardLayout';
import type { Card } from '../game/cards';

const cardSrc = (card: Card) =>
  card.rank === 'Joker' ? '/cards/joker.svg' : `/cards/${card.rank}-${card.suit}.svg`;

function destinationXY(move: Move, G: BackupState, owner: number, n: number): Point {
  switch (move.type) {
    case 'advance':
      return pegXY(owner, move.peg, move.to, n);
    case 'enter':
      return doorstepXY(owner, n);
    case 'swap':
    case 'joker':
      return pegXY(
        move.targetPlayer,
        move.targetPeg,
        G.pegs[String(move.targetPlayer)][move.targetPeg],
        n,
      );
  }
}

type Props = BoardProps<BackupState> & { onLeave?: () => void };

export function BoardView({
  G,
  ctx,
  moves,
  playerID,
  isActive,
  matchID,
  matchData,
  onLeave,
}: Props) {
  const seat = (id: string) => matchData?.find((p) => String(p.id) === id);
  const nameOf = (id: string) => seat(id)?.name ?? `Player ${id}`;
  // The server sends each seat's join `data`, but boardgame.io's FilteredMetadata type omits it.
  const colorOf = (id: string): string =>
    (seat(id) as { data?: { color?: string } } | undefined)?.data?.color ??
    playerColor(Number(id), ctx.numPlayers);
  const colors = Array.from({ length: ctx.numPlayers }, (_, p) => colorOf(String(p)));
  const dot = (id: string) => <span className="color-dot" style={{ background: colorOf(id) }} />;
  const partner = String(partnerOf(Number(playerID), ctx.numPlayers));
  const seated = matchData?.filter((p) => p.name).length ?? ctx.numPlayers;
  const waiting = seated < ctx.numPlayers;

  const [selected, setSelected] = useState<number | null>(null);
  const [selectedPeg, setSelectedPeg] = useState<number | null>(null);
  const hand = G.hands[playerID!] ?? [];
  const owner = pegOwnerFor(G, Number(playerID), ctx.numPlayers);
  const card = selected === null ? undefined : hand[selected];
  const options = card ? legalMoves(G, owner, card, ctx.numPlayers) : [];
  const moveablePegs = [...new Set(options.map((m) => m.peg))];

  const targets = options
    .map((move, moveIndex) => ({ move, moveIndex }))
    .filter(({ move }) => move.peg === selectedPeg)
    .map(({ move, moveIndex }) => ({
      ...destinationXY(move, G, owner, ctx.numPlayers),
      moveIndex,
    }));

  const mustFold =
    isActive &&
    hand.length > 0 &&
    hand.every((c) => legalMoves(G, owner, c, ctx.numPlayers).length === 0);

  const onPegClick = (peg: number) => {
    if (peg === selectedPeg) {
      setSelectedPeg(null);
      return;
    }
    setSelectedPeg(peg);
  };

  const onTargetClick = (moveIndex: number) => {
    moves.playCard(selected, moveIndex);
    setSelected(null);
    setSelectedPeg(null);
  };

  const topBar = onLeave && (
    <header className="topbar">
      <span>
        You: {dot(playerID!)}
        <strong>{nameOf(playerID!)}</strong> · partner {dot(partner)}
        {nameOf(partner)}
      </span>
      <span>
        Game code <strong className="code-chip">{matchID}</strong>
      </span>
      <span>
        {waiting ? (
          ''
        ) : isActive ? (
          <strong>Your turn</strong>
        ) : (
          `${nameOf(ctx.currentPlayer)}'s turn`
        )}
      </span>
      <button onClick={onLeave}>Leave</button>
    </header>
  );

  if (ctx.gameover) {
    return (
      <div className="game">
        {topBar}
        <h3 className="gameover">Game over: {ctx.gameover.winner.map(nameOf).join(' & ')} win!</h3>
      </div>
    );
  }

  return (
    <div className="game">
      {topBar}
      {waiting && (
        <div className="waiting">
          Waiting for players ({seated}/{ctx.numPlayers}) · share code <strong>{matchID}</strong>
        </div>
      )}
      <div className="table">
        <div className="board-area">
          <div className="board-circle">
            <BoardSvg
              pegs={G.pegs}
              numPlayers={ctx.numPlayers}
              colors={colors}
              owner={owner}
              selectedPeg={selectedPeg}
              moveablePegs={isActive ? moveablePegs : []}
              targets={isActive ? targets : []}
              onPegClick={onPegClick}
              onTargetClick={onTargetClick}
            />
          </div>
        </div>
        <div className="hand">
          {hand.map((c, i) => (
            <button
              key={c.id}
              onClick={() => {
                setSelected(i);
                setSelectedPeg(null);
              }}
              disabled={!isActive}
              className={i === selected ? 'card selected' : 'card'}
            >
              <img src={cardSrc(c)} alt={`${c.rank} ${c.suit ?? ''}`} />
            </button>
          ))}
          {mustFold && (
            <button onClick={() => moves.fold()} className="fold">
              No moves, fold
            </button>
          )}
        </div>
        <aside className="side">
          <div className="deck">
            <div className="stack">
              {Array.from({ length: Math.min(5, Math.ceil((G.deckCount ?? 0) / 20)) }, (_, i) => (
                <img key={i} src="/cards/back.svg" alt="" style={{ top: -i * 3, left: i * 3 }} />
              ))}
              <span className="count">{G.deckCount ?? 0}</span>
            </div>
            <div className="deal-pips">
              {Array.from({ length: 6 }, (_, i) => (
                <span key={i} className={i < G.dealNumber ? 'pip done' : 'pip'} />
              ))}
            </div>
          </div>
          {Object.keys(G.hands)
            .filter((id) => id !== playerID)
            .map((id) => (
              <div
                key={id}
                className={`opponent ${ctx.currentPlayer === id ? 'active' : ''} ${seat(id)?.name && seat(id)?.isConnected === false ? 'offline' : ''}`}
              >
                <span className="name">
                  {dot(id)}
                  {nameOf(id)}
                  {id === partner && <span className="partner-tag">partner</span>}
                  {G.dealer === id && <span className="dealer-chip">D</span>}
                  {/* compact hand size, shown instead of the fanned backs on small screens */}
                  <span className="hand-count">
                    <img src="/cards/back.svg" alt="" />
                    {G.handCounts?.[id] ?? 0}
                  </span>
                </span>
                <div className="backs">
                  {Array.from({ length: G.handCounts?.[id] ?? 0 }, (_, i) => (
                    <img key={i} src="/cards/back.svg" alt="" />
                  ))}
                </div>
              </div>
            ))}
        </aside>
      </div>
    </div>
  );
}
