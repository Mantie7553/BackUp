import { LobbyClient } from 'boardgame.io/client';

export const SERVER = import.meta.env.DEV
  ? `http://${window.location.hostname}:8000`
  : window.location.origin;

const GAME = 'backup';
const lobby = new LobbyClient({ server: SERVER });

export interface Session {
  code: string;
  name: string;
  playerID: string;
  credentials: string;
}

const LAST_KEY = 'backup:last';
const NAME_KEY = 'backup:name';
const seatKey = (code: string, name: string) => `backup:seat:${code}:${name.toLowerCase()}`;

export const savedName = () => localStorage.getItem(NAME_KEY) ?? '';

export function lastGame(): { code: string; name: string } | null {
  try {
    return JSON.parse(localStorage.getItem(LAST_KEY) ?? 'null');
  } catch {
    return null;
  }
}

export function leaveGame() {
  localStorage.removeItem(LAST_KEY);
}

export async function createGame(numPlayers: 4 | 6): Promise<string> {
  const { matchID } = await lobby.createMatch(GAME, { numPlayers });
  return matchID;
}

export async function joinGame(rawCode: string, rawName: string): Promise<Session> {
  const code = rawCode.trim().toUpperCase();
  const name = rawName.trim();
  if (!name) throw new Error('Enter your name first.');
  if (!code) throw new Error('Enter a game code.');

  let match;
  try {
    match = await lobby.getMatch(GAME, code);
  } catch {
    throw new Error(`No game found with code ${code}.`);
  }

  localStorage.setItem(NAME_KEY, name);
  const remember = (s: Session) => {
    localStorage.setItem(
      seatKey(code, name),
      JSON.stringify({ playerID: s.playerID, credentials: s.credentials }),
    );
    localStorage.setItem(LAST_KEY, JSON.stringify({ code, name }));
    return s;
  };

  // Already seated here from this device? Rejoin with the saved credentials.
  const saved = localStorage.getItem(seatKey(code, name));
  if (saved) {
    const { playerID, credentials } = JSON.parse(saved);
    const seat = match.players.find((p) => String(p.id) === playerID);
    if (seat?.name?.toLowerCase() === name.toLowerCase()) {
      return remember({ code, name: seat.name, playerID, credentials });
    }
  }

  if (match.players.some((p) => p.name?.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Someone named ${name} is already in this game. Pick a different name.`);
  }
  const free = match.players.find((p) => !p.name);
  if (!free) throw new Error('That game is full.');

  const playerID = String(free.id);
  const { playerCredentials } = await lobby.joinMatch(GAME, code, { playerID, playerName: name });
  return remember({ code, name, playerID, credentials: playerCredentials });
}
