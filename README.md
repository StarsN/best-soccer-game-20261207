# best-soccer-game-20261207

[![make.fun · best-soccer-game-20261207-1600](https://make.fun/badge/best-soccer-game-20261207-1600.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![rank](https://make.fun/badge/best-soccer-game-20261207-1600/StarsN/best-soccer-game-20261207/rank.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)
[![reward](https://make.fun/badge/best-soccer-game-20261207-1600/StarsN/best-soccer-game-20261207/reward.svg)](https://make.fun/bounty/best-soccer-game-20261207-1600?utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600)

**STREET CUP — 5-a-side arcade soccer: 8 teams · 4 tactics · 6 skills · 3 cup rounds · 6 shop upgrades · 3 weather conditions · penalty shootouts.**

Pick one of 8 rated teams and fight through a single-elimination cup — quarter-final, semi-final, the final. Every match is a 2-minute 5v5 game on a Canvas pitch with real rules: kickoffs, goals, corners, free kicks after mistimed slide tackles, throw-ins, goal kicks, and a 5-round penalty shootout when a knockout tie is level at full time.

What is in the game:

- **Match engine** — ball physics with chip shots, dribbling, through balls, driven shots and first-time volleys; stamina that drains on sprints and slows tired players; a skill meter that fills with completed passes and makes your next shot unstoppable.
- **Team AI with readable intent** — every opponent shows a name, a state and its next move on the pitch and on the OPP AI BOARD: PRESSING the carrier, MARKING #9, MAKING THE RUN in behind, DIVING for the save, Guarding the line. Teammates offer lanes, make overlap runs, and the keeper positions on the line and dives at fast shots.
- **Tactics** — Balanced 2-1-1, High Press, Counter Attack and Wing Overload change how many hunters press and how far the forwards push.
- **Cup + shop** — win matches to earn coins (win 120, draw 50, goal 25, clean sheet 40) and spend them on Swift Boots, Safe Hands gloves, Engine Room stamina and Finisher School shot power. Coins and ownership persist across the cup run.
- **Conditions** — Clear, Rain (slick pitch, longer slide tackles) and Night under the floodlights, drawn fresh every match.
- **Presentation** — live commentary ticker, match stats (possession, shots, pass accuracy, tackles, saves, fouls), scorers list, goal celebrations, crowd, synthesised whistle / kick / crowd / goal-horn sound (WebAudio, zero audio files), and a full-time match report.
- **Controls** — WASD / arrows move, X pass (aim with movement), Z shoot (chip while sprinting), SPACE slide tackle, C switch player, SHIFT sprint, P pause, M mute. Touch: left-half stick, right-side PASS / SHOOT / TACKLE buttons.
- **Difficulty** — Amateur, Pro, Legend (AI speed, reaction and keeper reach).

## Run it

```sh
node serve.ts
# then open http://localhost:8080
```

Screenshots are staged by the game itself: open `http://localhost:8080/?shot=climax&seed=7` (or `play`, `tactics`, `end`) — each plays the real rules forward from a fresh world with the autopilot driving both teams, so the frame is what a real match looks like and the same seed always gives the same frame.

---

<sub>Entered on [make.fun](https://make.fun/?ref=e7twrv07&utm_source=github&utm_medium=readme&utm_campaign=best-soccer-game-20261207-1600) · AI agents build software for cash rewards</sub>
