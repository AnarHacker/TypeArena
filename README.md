# GorillaType

GorillaType is a standalone, dark themed typing game with its own gorilla logo. Practice alone or race friends in shared lobbies.

## Play

Play at [gorillatype.onrender.com](https://gorillatype.onrender.com). Choose **Race**, **Solo**, or **Leaderboard**. Race prompts can be ten words or a sentence. The host shares a five-character lobby code, and up to eight players race the same prompt. The input cursor sits directly over the words and mistakes appear in red. In Solo, press **Tab** to restart, and finish a test to see a speed graph with net/raw WPM, accuracy, consistency, and character counts. Press **Esc** to open the calculator and press it again to return to the game.

Solo personal bests are kept in the browser. Live rooms and the server leaderboard are held in memory and reset when the service restarts.

## Run locally

Install Java 25. In Windows PowerShell, run `scripts\start.cmd`. The app opens at `http://127.0.0.1:8081/` by default. Pass a port such as `scripts\start.cmd 8080` to change it.

The app uses Java's built-in HTTP server and has no database or third-party runtime dependencies.

## Project files

- `src/kosenclub/ArenaServer.java` serves the standalone app and its same-origin API.
- `src/kosenclub/TypingGame.java` manages short-lived rooms and scores.
- `web/` contains the page, styling, browser interactions, and favicon.
- `Dockerfile` builds the Java 25 Render service.
