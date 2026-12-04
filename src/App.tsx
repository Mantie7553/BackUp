import { Client } from 'boardgame.io/react';
import { Local, SocketIO } from 'boardgame.io/multiplayer';
import { Backup } from './game/Backup';
import { BoardView } from './client/BoardView';
import { JoinScreen } from './client/JoinScreen';
import { leaveGame, SERVER, type Session } from './client/lobby';
import { useState } from 'react';

const OnlineClient = Client({
  game: Backup,
  board: BoardView,
  multiplayer: SocketIO({ server: SERVER }),
});

// Hot-seat mode for testing alone: open the page with ?local
const LocalClient = Client({
  game: Backup,
  board: BoardView,
  numPlayers: 6,
  multiplayer: Local(),
});
const isLocal = new URLSearchParams(window.location.search).has('local');

function HotSeat() {
  const [viewing, setViewing] = useState('0');
  return (
    <div className="hotseat">
      <div>
        {['0', '1', '2', '3', '4', '5'].map((id) => (
          <button key={id} onClick={() => setViewing(id)} disabled={id === viewing}>
            Player {id}
          </button>
        ))}
      </div>
      <LocalClient playerID={viewing} />
    </div>
  );
}

export default function App() {
  const [session, setSession] = useState<Session | null>(null);

  if (isLocal) return <HotSeat />;
  if (!session) return <JoinScreen onJoined={setSession} />;

  return (
    <OnlineClient
      matchID={session.code}
      playerID={session.playerID}
      credentials={session.credentials}
      onLeave={() => {
        leaveGame();
        setSession(null);
      }}
    />
  );
}
