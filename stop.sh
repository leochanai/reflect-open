#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_KEY="$(printf '%s' "$ROOT_DIR" | cksum | awk '{print $1}')"
SESSION_NAME="reflect-open-dev-${RUN_KEY}"
RUN_DIR="${TMPDIR:-/tmp}"
RUN_DIR="${RUN_DIR%/}/${SESSION_NAME}"
LOG_FILE="${RUN_DIR}/tauri-dev.log"

session_exists() {
  local sessions
  sessions="$(screen -ls 2>/dev/null || true)"
  grep -Eq "^[[:space:]]*[0-9]+\.${SESSION_NAME}[[:space:]]" <<< "$sessions"
}

if ! command -v screen >/dev/null 2>&1; then
  echo "未找到 screen，无法查询 Reflect Dev 后台会话。" >&2
  exit 1
fi

rm -f "${RUN_DIR}/tauri-dev.pid"
if ! session_exists; then
  echo "Reflect Dev 未通过快速启动脚本运行。"
  exit 0
fi

echo "正在停止 Reflect Dev…"
# Ctrl-C lets Tauri shut down the app, Vite, and its sidecar cleanly.
screen -S "$SESSION_NAME" -X stuff $'\003' 2>/dev/null || true

for _ in {1..40}; do
  session_exists || break
  sleep 0.25
done

if session_exists; then
  screen -S "$SESSION_NAME" -X quit 2>/dev/null || true
  echo "Reflect Dev 未在 10 秒内退出，已关闭专属后台会话。"
else
  echo "Reflect Dev 已停止。"
fi
echo "日志保留在：${LOG_FILE}"
