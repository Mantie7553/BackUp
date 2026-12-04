import { useState } from 'react';
import { createGame, joinGame, lastGame, savedColor, savedName, type Session } from './lobby';
import { HexColorPicker } from 'react-colorful';

export function JoinScreen({ onJoined }: { onJoined: (s: Session) => void }) {
  const [name, setName] = useState(savedName);
  const [color, setColor] = useState(savedColor);
  const [code, setCode] = useState('');
  const [numPlayers, setNumPlayers] = useState<4 | 6>(4);
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);
  const [error, setError] = useState('');
  const last = lastGame();

  const run = async (task: () => Promise<Session>) => {
    setError('');
    setBusy(true);
    // The free server sleeps when idle; tell people why the first request is slow.
    const timer = setTimeout(() => setSlow(true), 3000);
    try {
      onJoined(await task());
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Something went wrong. Try again.');
    } finally {
      clearTimeout(timer);
      setBusy(false);
      setSlow(false);
    }
  };

  const onCreate = () =>
    run(async () => {
      if (!name.trim()) throw new Error('Enter your name first.');
      return joinGame(await createGame(numPlayers), name, color);
    });

  return (
    <div className="join">
      <h1>Backup</h1>

      {last && (
        <button
          className="primary"
          disabled={busy}
          onClick={() => run(() => joinGame(last.code, last.name, color))}
        >
          Rejoin game {last.code} as {last.name}
        </button>
      )}

      <label>
        Your name
        <input value={name} onChange={(e) => setName(e.target.value)} maxLength={20} autoFocus />
      </label>

      <section>
        <h2>Join a game</h2>
        <div className="row">
          <input
            className="code"
            placeholder="CODE"
            value={code}
            onChange={(e) => setCode(e.target.value.toUpperCase())}
            onKeyDown={(e) => e.key === 'Enter' && run(() => joinGame(code, name, color))}
            maxLength={4}
          />
          <button
            className="primary"
            disabled={busy}
            onClick={() => run(() => joinGame(code, name, color))}
          >
            Join
          </button>
        </div>
      </section>

      <section>
        <h2>Select Peg Color</h2>
        <HexColorPicker color={color} onChange={setColor} />
        <p>
          <span className="color-dot" style={{ background: color }} />
          {color}
        </p>
      </section>

      <section>
        <h2>Start a new game</h2>
        <div className="row">
          {([4, 6] as const).map((n) => (
            <label key={n} className="radio">
              <input type="radio" checked={numPlayers === n} onChange={() => setNumPlayers(n)} />
              {n} players
            </label>
          ))}
          <button className="primary" disabled={busy} onClick={onCreate}>
            Create
          </button>
        </div>
      </section>

      {slow && <p className="note">Waking up the server, this can take up to a minute…</p>}
      {error && <p className="error">{error}</p>}
    </div>
  );
}
