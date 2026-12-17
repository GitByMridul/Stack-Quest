# Stack Quest: The Full-Stack Citadel

A 3D interview-prep game for Angular + .NET developers. You recall answers, fix real code and explain concepts to beat "bug creatures". Every answer feeds an FSRS spaced-repetition schedule, so beaten creatures come back when your memory of them starts to fade.

## Run it (3 terminals)

```bash
# 1. API (http://localhost:5180, OpenAPI at /openapi/v1.json)
cd backend/StackQuest.Api && dotnet run

# 2. Game (http://localhost:4200, proxies /api to :5180)
cd frontend/stack-quest && npm install && npm start

# 3. Checks
cd frontend/stack-quest && npm run lint:content && npm test && npm run e2e
cd backend && dotnet test
```

The game also works without the API: guest progress is saved in IndexedDB.

## How the learning loop is built

| Research finding | Where it lives |
|---|---|
| Retrieval practice | Every encounter starts with free recall. A Choice Golem shows its options only after a failed recall attempt or a paid hint (`pages/play.ts`) |
| Spacing (FSRS) | `srs/progress.store.ts` uses ts-fsrs. The game suggests Again/Hard/Good/Easy from correctness and speed, and the player can override it |
| Points don't equal learning | XP is cosmetic. Readiness = 80% mean retrievability + 20% best boss grade. The Mastery Map and weak-spot report use FSRS data only |
| Learn before you fight | Normal levels open with animated Codex lessons (`pages/lesson.ts`): one idea at a time with key terms highlighted, code typed line by line, then a recall check before the creatures. The Library collects every page |
| Story | Daisy the owl archivist narrates a 3-part prologue (world map, first visit) and a story beat on each island (`story` in `content/islands.ts`) |
| Interleaving | Rift levels and bosses mix topics and islands (`buildRun` in `pages/play.ts`) |
| Low stakes | A wrong answer never ends a run. You see the explanation, and the card is rescheduled within minutes |
| Learning from failure | A miss shows the correct answer and the matching Codex page. Outside bosses, the creature returns once at the end of the level for a second chance. Accuracy counts first attempts only (`engine/run.ts`) |
| Quick practice | Flash Cards (`pages/cards.ts`): think, flip, rate 1–4 from the keyboard. Due cards come first, then your weakest. Each rating is an FSRS review |

## Status against GAME_PLAN phases

| Phase | Status |
|---|---|
| 0 Setup | ✅ Angular 22 (zoneless) app, .NET 10 API, CLAUDE.md |
| 1 Core loop (2D) | ✅ content schema + lint, recall/mcq/order/bug engine, Codex, results, FSRS, Daily Review Gate, IndexedDB |
| 2 3D world | ✅ Citadel map, island hub with portals and click-to-move mage, creature arena with spell/hit/shield/defeat animations, 2D toggle, reduced motion |
| 3 Code Forge + Echo Spirit | ✅ regex-checked forge puzzles, keyword-rubric explanations, Web Speech voice input |
| 4 Backend | ✅ Identity auth, `/api/progress` sync with client-side merge, `/api/boss/results`, `/api/leaderboard`, EF Core migrations, integration tests |
| 5 Islands + bosses | ✅ Boss mode (timer, 2 drill-down follow-ups per miss, S/A/B/C grade, B+ unlocks), Rift, Final Panel (45 min), Mastery Map, readiness, weak spots. Content: see `src/content/islands/` |
| 6 Multiplayer / AI | ⏳ not started (optional) |
| 7 Polish / deploy | ⏳ partial: no sound or achievements yet, not deployed |

## Deliberate differences from the plan (each kept small on purpose)
- **No Nx.** A plain Angular CLI app with `engine/`, `srs/`, `content/` and `three/` folders standing in for the libs. Move to Nx when there is a second app.
- **Plain Three.js instead of angular-three.** This is the plan's own fallback. It avoids version friction with Angular 22.
- **Procedural low-poly models instead of Kenney GLBs.** No downloads and no licences. Swap them in `three/scene-kit.ts`.
- **Textarea editor instead of Monaco.** Forge checks are regex rules, not TS run in a web worker. Monaco is about 3 MB and needs worker config. Upgrade when the puzzles need real type checking.
- **Identity API bearer tokens instead of hand-rolled JWT.** `MapIdentityApi` gives register, login and refresh in one line. There is no refresh-token flow in the client yet: an expired token logs out, and the local save keeps working.
- **Progress stored as one JSON document per user.** The client merges (newest review per card wins, best boss grade wins) before it uploads.
