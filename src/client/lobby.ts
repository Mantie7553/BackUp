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
const COLOR_KEY = 'backup:color';
const seatKey = (code: string, name: string) => `backup:seat:${code}:${name.toLowerCase()}`;

export const DEFAULT_COLOR = '#2123cc';

export const savedName = () => localStorage.getItem(NAME_KEY) ?? '';
export const savedColor = () => localStorage.getItem(COLOR_KEY) ?? DEFAULT_COLOR;

const rgb = (hex: string) => {
  const h = hex.replace('#', '');
  const full = h.length === 3 ? [...h].map((c) => c + c).join('') : h;
  const n = parseInt(full, 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
};

/** True when two colors are the same or too close to tell apart on the board. */
export function colorsClash(a: string, b: string): boolean {
  const [r1, g1, b1] = rgb(a);
  const [r2, g2, b2] = rgb(b);
  return Math.hypot(r1 - r2, g1 - g2, b1 - b2) < 40;
}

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

export async function joinGame(rawCode: string, rawName: string, color: string): Promise<Session> {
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

  const checkColor = (myID?: string) => {
    const taken = match.players.find(
      (p) => String(p.id) !== myID && p.name && p.data?.color && colorsClash(p.data.color, color),
    );
    if (taken) {
      throw new Error(`That color is too close to ${taken.name}'s. Pick a different one.`);
    }
  };

  localStorage.setItem(NAME_KEY, name);
  const remember = (s: Session) => {
    localStorage.setItem(COLOR_KEY, color);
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
      checkColor(playerID);
      await lobby.updatePlayer(GAME, code, { playerID, credentials, data: { color } });
      return remember({ code, name: seat.name, playerID, credentials });
    }
  }

  if (match.players.some((p) => p.name?.toLowerCase() === name.toLowerCase())) {
    throw new Error(`Someone named ${name} is already in this game. Pick a different name.`);
  }
  const free = match.players.find((p) => !p.name);
  if (!free) throw new Error('That game is full.');
  checkColor();

  const playerID = String(free.id);
  const { playerCredentials } = await lobby.joinMatch(GAME, code, {
    playerID,
    playerName: name,
    data: { color },
  });
  return remember({ code, name, playerID, credentials: playerCredentials });
}
