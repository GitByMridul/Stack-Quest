# Stack Quest: conventions for Claude Code

3D interview-prep game for Angular + .NET developers. Spec: `GAME_PLAN.md` (paste the original plan there). Status: `README.md`.

## Rules
- **Never run `git commit` / `git push`.** Suggest a commit message instead.
- Learning science beats polish: free recall comes before options; mastery = FSRS retrievability, never XP.
- Every question needs an official-docs `source` (angular.dev, learn.microsoft.com, rxjs.dev, typescriptlang.org, developer.mozilla.org). `npm run lint:content` enforces it and runs before `npm run build`.
- Only CC0 / credited assets; record them in `CREDITS.md`.

## Frontend (`frontend/stack-quest`, Angular 22, zoneless)
- Standalone components, `ChangeDetectionStrategy.OnPush`, signals for all state, `input()/output()`, built-in control flow, strict TS, no `any`.
- `src/app/engine/`: pure TS game logic (grading, Run state machine). No DOM or WebGL; unit-test it.
- `src/app/srs/`: ts-fsrs wrapper (`ProgressStore`), IndexedDB save, device merge.
- `src/app/three/`: plain Three.js (GAME_PLAN's fallback path). It only renders state.
- `src/content/islands/<id>/{items,codex}.json`: question bank. New island folder → add its imports in `src/app/content/islands.ts`.
- Tests: `npm test` (Vitest), `npm run e2e` (Playwright using the installed Chrome).

## Backend (`backend/`, .NET 10 minimal API)
- `Program.cs` wiring, `Endpoints.cs` routes, `AppDb.cs` EF Core (SQLite). Identity API endpoints (bearer tokens) under `/api`.
- Migrations: `dotnet tool run dotnet-ef migrations add <Name> --project StackQuest.Api`.
- Tests: `dotnet test` (WebApplicationFactory integration tests).
