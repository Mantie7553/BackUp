import { Server, Origins } from 'boardgame.io/server';
import serve from 'koa-static';
import { fileURLToPath } from 'node:url';
import { randomUUID } from 'node:crypto';
import { Backup } from './game/Backup';

// Short, easy-to-read room codes (no I, O, 0, 1).
const ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ';
const issued = new Set<string>();
function roomCode(): string {
  for (;;) {
    let code = '';
    for (let i = 0; i < 4; i++) code += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
    if (!issued.has(code)) {
      issued.add(code);
      return code;
    }
  }
}

const server = Server({
  games: [Backup],
  origins: [Origins.LOCALHOST_IN_DEVELOPMENT],
  uuid: roomCode,
  // Seat credentials must stay long and unguessable (they default to uuid()).
  generateCredentials: () => randomUUID(),
});

// Serve the built client so one service hosts both the page and the game API.
server.app.use(serve(fileURLToPath(new URL('../dist', import.meta.url))));

const port = Number(process.env.PORT) || 8000;
server.run(port, () => console.log(`Backup server listening on http://localhost:${port}`));
