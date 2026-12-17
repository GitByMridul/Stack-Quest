#!/usr/bin/env bash
# Daily use: build the Angular game into the API's wwwroot and run everything on ONE port.
# Open http://localhost:5180 afterwards. Your data lives in backend/StackQuest.Api/App_Data/stackquest.db.
set -euo pipefail
ROOT="$(cd "$(dirname "$0")/.." && pwd)"

echo "Building the game..."
(cd "$ROOT/frontend/stack-quest" && npm ci --silent && npm run build)

rm -rf "$ROOT/backend/StackQuest.Api/wwwroot"
cp -r "$ROOT/frontend/stack-quest/dist/stack-quest/browser" "$ROOT/backend/StackQuest.Api/wwwroot"

echo "Starting Stack Quest on http://localhost:5180"
dotnet run --project "$ROOT/backend/StackQuest.Api" --launch-profile http
