#!/usr/bin/env bash
set -e
cd "$(dirname "$0")"

REQUIRED_IMPORTS="import langchain, dotenv, requests, langgraph.checkpoint.sqlite"

check_py() {
  if [ -z "${1:-}" ] || [ ! -x "$1" ]; then
    return 1
  fi
  "$1" -c "$REQUIRED_IMPORTS" >/dev/null 2>&1
}

add_py() {
  # add a candidate only if it exists and is executable
  if [ -n "${1:-}" ] && [ -x "$1" ]; then
    cands+=("$1")
  fi
  return 0
}

find_python() {
  cands=()

  # 1) explicit override
  if [ -n "${CHAT_PYTHON:-}" ] && [ -x "$CHAT_PYTHON" ]; then
    echo "$CHAT_PYTHON"
    return 0
  fi

  # 2) current conda environment
  if [ -n "${CONDA_PREFIX:-}" ]; then
    add_py "$CONDA_PREFIX/bin/python"
  fi

  # 3) conda executable -> base + envs
  local conda_bin=""
  if [ -n "${CONDA_EXE:-}" ] && [ -x "$CONDA_EXE" ]; then
    conda_bin="$CONDA_EXE"
  else
    conda_bin="$(command -v conda 2>/dev/null || true)"
  fi
  if [ -n "$conda_bin" ]; then
    local base
    base="$("$conda_bin" info --base 2>/dev/null || true)"
    if [ -n "$base" ]; then
      add_py "$base/bin/python"
      if [ -d "$base/envs" ]; then
        for e in "$base"/envs/*; do
          add_py "$e/bin/python"
        done
      fi
    fi
    while IFS= read -r e; do
      if [ -n "$e" ]; then
        add_py "$e/bin/python"
      fi
    done < <("$conda_bin" env list 2>/dev/null | awk '!/^#/ && NF {print $NF}' || true)
  fi

  # 4) common Anaconda / Miniconda locations
  for root in \
    "$HOME/anaconda3" "$HOME/miniconda3" "$HOME/opt/anaconda3" "$HOME/opt/miniconda3" \
    "/opt/anaconda3" "/opt/miniconda3" "/opt/conda" \
    "/usr/local/anaconda3" "/usr/local/miniconda3"; do
    add_py "$root/bin/python"
    if [ -d "$root/envs" ]; then
      for e in "$root"/envs/*; do
        add_py "$e/bin/python"
      done
    fi
  done

  # 5) PATH fallback
  for c in python3 python; do
    local p
    p="$(command -v "$c" 2>/dev/null || true)"
    add_py "$p"
  done

  # dedupe + prefer an interpreter with required deps
  local seen=" "
  for p in "${cands[@]}"; do
    case "$seen" in
      *" $p "*) continue ;;
    esac
    seen="$seen$p "
    if check_py "$p"; then
      echo "$p"
      return 0
    fi
  done

  # fallback: first existing interpreter (caller will report missing deps)
  for p in "${cands[@]}"; do
    if [ -x "$p" ]; then
      echo "$p"
      return 0
    fi
  done
  return 1
}

PY="$(find_python || true)"
if [ -z "$PY" ]; then
  echo "[ERROR] No Anaconda / Miniconda Python found. Set CHAT_PYTHON to your python interpreter."
  exit 1
fi

echo "Using Python: $PY"
if ! "$PY" -c "$REQUIRED_IMPORTS" >/dev/null 2>&1; then
  echo "[ERROR] Missing deps: langchain, python-dotenv, requests or langgraph-checkpoint-sqlite"
  echo "        Install with: \"$PY\" -m pip install -U langchain langchain-openai python-dotenv requests langgraph-checkpoint-sqlite"
  echo "        Or set CHAT_PYTHON to a conda environment that already has them."
  exit 1
fi

exec "$PY" server.py "$@"
