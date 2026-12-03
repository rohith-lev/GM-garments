#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
PG_BIN="/usr/lib/postgresql/18/bin"
PG_DATA="$PROJECT_DIR/.gm-pg"
PG_SOCKET="/tmp/opencode"
PG_PORT="55432"

mkdir -p "$PG_SOCKET"

if "$PG_BIN/pg_isready" -h "$PG_SOCKET" -p "$PG_PORT" >/dev/null 2>&1; then
  echo "PostgreSQL is already running on $PG_SOCKET:$PG_PORT"
  exit 0
fi

# Clean up stale PID file if PostgreSQL is not actually running
if [ -f "$PG_DATA/postmaster.pid" ]; then
  OLD_PID="$(head -n 1 "$PG_DATA/postmaster.pid" 2>/dev/null || true)"
  COMM=""
  if [ -n "$OLD_PID" ] && kill -0 "$OLD_PID" 2>/dev/null; then
    COMM="$(ps -p "$OLD_PID" -o comm= 2>/dev/null || true)"
  fi
  if [[ "$COMM" != *postgres* ]]; then
    echo "Removing stale postmaster.pid (old PID: ${OLD_PID:-unknown})..."
    rm -f "$PG_DATA/postmaster.pid"
  fi
fi

exec "$PG_BIN/postgres" -D "$PG_DATA" -p "$PG_PORT" -k "$PG_SOCKET"
