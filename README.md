# Backup

An online version of the family peg-and-card board game, playable from separate houses in the browser. Built with [boardgame.io](https://boardgame.io), React and Vite.

## How to play online

1. One person opens the site, enters their name, picks **4 or 6 players** and clicks **Create**.
2. They share the 4-letter game code (e.g. `BDZU`) with everyone else.
3. Everyone else enters their name and the code and clicks **Join**. Seats fill in order. The game starts once every seat is taken.
4. If you refresh or close the tab, use the **Rejoin** button to get your seat and cards back.

Partners sit across from each other. Once all your pegs are home, you play your partner's pegs. The first team to get every peg home wins.

### Cards

| Card    | Effect                                         |
| ------- | ---------------------------------------------- |
| A       | Move 1, or bring a peg out                     |
| 2, 4–10 | Move forward that many spaces                  |
| 3       | Move back 3                                    |
| J       | Swap one of your pegs with another player's    |
| Q       | Move 12                                        |
| K       | Bring a peg out                                |
| Joker   | Replace another player's peg with one of yours |

If none of your cards can move, you have to fold your hand.

## Development

Requires Node 20+.

```sh
npm install
npm run server   # game server on http://localhost:8000 (restarts on change)
npm run dev      # client on http://localhost:5173
```

Open several browser windows with different names to play against yourself. To test alone without the server, open `http://localhost:5173/?local` for hot-seat mode with a player switcher.

| Script                 | What it does                                                                |
| ---------------------- | --------------------------------------------------------------------------- |
| `npm run dev`          | Vite dev server for the client                                              |
| `npm run server`       | Game server in watch mode                                                   |
| `npm run build`        | Type-check and build the client into `dist/`                                |
| `npm start`            | Production server: game API plus the built client on `$PORT` (default 8000) |
| `npm test`             | Game rules and simulation tests (Vitest)                                    |
| `npm run lint`         | ESLint                                                                      |
| `npm run format`       | Format every file with Prettier                                             |
| `npm run format:check` | Check formatting without changing files                                     |

### Code style

Formatting is handled by [Prettier](https://prettier.io) (`.prettierrc.json`): 2-space indents, single quotes, semicolons, 100-character lines, LF line endings. `.editorconfig` and `.gitattributes` keep editors and Git consistent. In VS Code, install the recommended extensions and files format on save. Otherwise run `npm run format` before committing.

### Layout

- `src/game/`: game rules (`Backup.ts`, `board.ts`, `cards.ts`) and tests. These run on both the server and the client.
- `src/client/`: board rendering, join screen, lobby helpers.
- `src/server.ts`: boardgame.io server; also serves `dist/`.
- `public/`: card images and board background.

## Deploying (Render)

Create a **Web Service** from this repo:

- **Build command:** `npm install && npm run build`
- **Start command:** `npm start`
- **Instance type:** Free

Games are kept in memory. On the free tier the server sleeps after about 15 minutes with no visitors. The first visit after that takes 30–60 seconds, and any game in progress is lost, as it is after a redeploy.
