# TypeArena

TypeArena is a standalone, dark themed typing game. Practice alone or race friends in shared lobbies.

## Play

Open the hosted game at [typearena.onrender.com](https://typearena.onrender.com) (pending service publication). Choose **Race**, **Solo**, or **Leaderboard**. Race prompts can be ten words or a sentence. The host shares a five-character lobby code, and up to eight players race the same prompt. The input cursor sits directly over the words and mistakes appear in red.

Solo personal bests are kept in the browser. Live rooms and the server leaderboard are held in memory and reset when the service restarts.

## Run locally

Install Java 25. In Windows PowerShell, run `scripts\start.cmd`. The app opens at `http://127.0.0.1:8081/` by default. Pass a port such as `scripts\start.cmd 8080` to change it.

The app uses Java's built-in HTTP server and has no database or third-party runtime dependencies.

## Project files

- `src/kosenclub/ArenaServer.java` serves the standalone app and its same-origin API.
- `src/kosenclub/TypingGame.java` manages short-lived rooms and scores.
- `web/` contains the page, styling, browser interactions, and favicon.
- `Dockerfile` builds the Java 25 Render service.
