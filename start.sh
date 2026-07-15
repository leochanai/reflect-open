#!/usr/bin/env bash

set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
RUN_KEY="$(printf '%s' "$ROOT_DIR" | cksum | awk '{print $1}')"
SESSION_NAME="reflect-open-dev-${RUN_KEY}"
RUN_DIR="${TMPDIR:-/tmp}"
RUN_DIR="${RUN_DIR%/}/${SESSION_NAME}"
LOG_FILE="${RUN_DIR}/tauri-dev.log"
SCREEN_RC="${RUN_DIR}/screenrc"

session_exists() {
  local sessions
  sessions="$(screen -ls 2>/dev/null || true)"
  grep -Eq "^[[:space:]]*[0-9]+\.${SESSION_NAME}[[:space:]]" <<< "$sessions"
}

print_start_failure() {
  # `screen` can close before its logger has flushed the final compiler output.
  for _ in {1..20}; do
    if grep -Eq 'is not supported|ELIFECYCLE|ERR_PNPM|beforeDevCommand.*non-zero' "$LOG_FILE" 2>/dev/null; then
      break
    fi
    sleep 0.25
  done
  if grep -q 'rustc .* is not supported' "$LOG_FILE" 2>/dev/null; then
    echo "检测到 Rust 工具链不满足依赖要求：" >&2
    sed -n '/rustc .* is not supported/,/Either upgrade rustc/p' "$LOG_FILE" >&2
    echo "当前工具链：$(rustc --version 2>/dev/null || echo '未找到 rustc')" >&2
    echo "请升级 Rust 后重试；脚本不会自动修改全局工具链。" >&2
  else
    tail -n 80 "$LOG_FILE" >&2 || true
  fi
  echo "完整日志：${LOG_FILE}" >&2
}

cd "$ROOT_DIR"

if ! command -v pnpm >/dev/null 2>&1; then
  echo "未找到 pnpm，请先安装并确保它在 PATH 中。" >&2
  exit 1
fi

if ! command -v screen >/dev/null 2>&1; then
  echo "未找到 screen，无法创建持续的后台 Tauri 会话。" >&2
  exit 1
fi

if [[ ! -d node_modules ]]; then
  echo "依赖尚未安装，请先在仓库根目录执行 pnpm install。" >&2
  exit 1
fi

if session_exists; then
  echo "Reflect Dev 已在运行（会话 ${SESSION_NAME}）。"
  echo "日志：${LOG_FILE}"
  exit 0
fi

mkdir -p "$RUN_DIR"
rm -f "${RUN_DIR}/tauri-dev.pid"
: > "$LOG_FILE"
cat > "$SCREEN_RC" <<EOF
startup_message off
deflog on
logfile ${LOG_FILE}
logfile flush 1
EOF

echo "正在后台启动 Reflect Dev…"
screen -dmS "$SESSION_NAME" -c "$SCREEN_RC" \
  bash -lc 'cd "$1" && export NO_COLOR=1 FORCE_COLOR=0 CARGO_TERM_COLOR=never && exec pnpm tauri:dev' _ "$ROOT_DIR"

sleep 1
if ! session_exists; then
  echo "Reflect Dev 启动失败。" >&2
  print_start_failure
  exit 1
fi

echo "Reflect Dev 已在后台启动（会话 ${SESSION_NAME}）。"
echo "日志：${LOG_FILE}"
echo "查看实时输出：screen -r ${SESSION_NAME}"
echo "停止：${ROOT_DIR}/stop.sh"
