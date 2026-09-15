#!/bin/bash
set -e
ASLI_PROJECT="$(cd "$(dirname "$0")" && pwd)"
for ASLI_PYTHON in "$ASLI_PROJECT/backend/.venv/bin/python" "$ASLI_PROJECT/../../work/venv/bin/python"; do
  if [ -x "$ASLI_PYTHON" ]; then
    exec "$ASLI_PYTHON" "$ASLI_PROJECT/scripts/local_preview.py"
  fi
done
printf 'Create backend/.venv and install backend/requirements.txt as described in README.md, then run this launcher again.\n'
exit 1
