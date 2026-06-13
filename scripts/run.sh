#!/usr/bin/env bash
# Launch MARK: development server by default, or production build + start.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

MODE="${1:-dev}"

if [[ ! -f .env ]]; then
  if [[ -f .env.example ]]; then
    cp .env.example .env
    echo "Created .env from .env.example — set IRON_SESSION_PASSWORD (32+ chars), MARK_APP_PASSWORD, and GEMINI_API_KEY."
  else
    echo "Missing .env and .env.example. Create .env with the required variables."
    exit 1
  fi
fi

if [[ ! -d node_modules ]]; then
  echo "Installing dependencies (npm ci)…"
  npm ci
fi

DATA_DIR="${MARK_DATA_DIR:-data}"
mkdir -p "$DATA_DIR"

if [[ "$MODE" == "prod" ]]; then
  echo "Building MARK…"
  npm run build
  echo "Starting production server on http://localhost:3000"
  exec npm run start
fi

if [[ "$MODE" != "dev" ]]; then
  echo "Usage: $0 [dev|prod]"
  echo "  dev  — next dev (default)"
  echo "  prod — next build && next start"
  exit 1
fi

echo "Starting MARK (development) at http://localhost:3000"
exec npm run dev
