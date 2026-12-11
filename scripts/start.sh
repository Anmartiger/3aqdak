#!/usr/bin/env bash
# Starts 3aqdak: the web app right away, and in the background a local llama-server running
# Qwen3-4B-Instruct on CPU. The app waits for the model (lib/llm.ts), so the port opens immediately
# and Replit's deployment health check passes while the model is still downloading.
set -euo pipefail
cd "$(dirname "$0")/.."

LLAMA_TAG="${LLAMA_TAG:-b13146}"
MODEL_URL="${MODEL_URL:-https://huggingface.co/unsloth/Qwen3-4B-Instruct-2507-GGUF/resolve/main/Qwen3-4B-Instruct-2507-Q4_K_M.gguf}"
MODEL_FILE="models/$(basename "$MODEL_URL")"
LLAMA_PORT="${LLAMA_PORT:-8080}"
LLAMA_LOG="models/llama-server.log"
export LLM_BASE_URL="http://127.0.0.1:$LLAMA_PORT/v1"

log() { echo "[model] $*" >&2; }

# The pinned llama.cpp release if this machine has its libraries, otherwise llama-server from Nix (.replit).
pick_server() {
  if [ ! -x bin/llama/llama-server ]; then
    log "downloading llama.cpp $LLAMA_TAG (CPU build)"
    mkdir -p bin/llama
    curl -fsSL "https://github.com/ggml-org/llama.cpp/releases/download/$LLAMA_TAG/llama-$LLAMA_TAG-bin-ubuntu-x64.tar.gz" \
      | tar -xz -C bin/llama --strip-components=1 || log "llama.cpp download failed"
  fi
  if [ -x bin/llama/llama-server ] && ! LD_LIBRARY_PATH="$PWD/bin/llama" ldd bin/llama/llama-server 2>/dev/null | grep -q "not found"; then
    echo "$PWD/bin/llama/llama-server"
  elif command -v llama-server >/dev/null; then
    log "pinned build is missing system libraries; using llama-server from Nix"
    command -v llama-server
  fi
}

run_model() {
  mkdir -p models
  if [ ! -f "$MODEL_FILE" ]; then
    log "downloading $(basename "$MODEL_FILE") (~2.5 GB, first start only)"
    curl -fL --retry 5 -sS -o "$MODEL_FILE.part" "$MODEL_URL" || { log "ERROR: model download failed"; return 1; }
    mv "$MODEL_FILE.part" "$MODEL_FILE"
  fi
  local server
  server="$(pick_server)"
  [ -n "$server" ] || { log "ERROR: no usable llama-server found"; return 1; }
  # Keep the model up for the life of the VM: if llama-server ever exits, start it again.
  while true; do
    log "loading the model with $server (log: $LLAMA_LOG)"
    # -c covers one clause or question with its articles; --parallel 1 because lib/llm.ts runs one generation at a time.
    LD_LIBRARY_PATH="$(dirname "$server"):${LD_LIBRARY_PATH:-}" "$server" \
      -m "$MODEL_FILE" --alias qwen3-4b-instruct --jinja \
      --host 127.0.0.1 --port "$LLAMA_PORT" -c 8192 --parallel 1 -t "${LLAMA_THREADS:-$(nproc)}" \
      >"$LLAMA_LOG" 2>&1 &
    local pid=$!
    until curl -fs "http://127.0.0.1:$LLAMA_PORT/health" >/dev/null 2>&1 || ! kill -0 $pid 2>/dev/null; do sleep 2; done
    kill -0 $pid 2>/dev/null && log "ready"
    wait $pid || true
    log "llama-server stopped; last lines of its log:"
    tail -n 20 "$LLAMA_LOG" >&2
    sleep 5
  done
}

# Deployments build in their own build step; in the workspace, build here so Run always serves current code.
if [ -z "${REPLIT_DEPLOYMENT:-}" ] || [ ! -d .next ]; then npm run build; fi

run_model &
exec npx next start -H 0.0.0.0 -p "${PORT:-3000}"
