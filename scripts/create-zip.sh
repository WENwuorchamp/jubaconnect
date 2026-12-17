#!/usr/bin/env bash
set -euo pipefail

PROJECT_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd -P)"
mkdir -p "$HOME/Downloads"
OUT_DOWNLOADS="$HOME/Downloads/jubaconnect-fullstack.zip"

echo "📦 Packaging JubaConnect full-stack project into $OUT_DOWNLOADS..."

python3 - "$PROJECT_ROOT" "$OUT_DOWNLOADS" <<'PYEOF'
import os
import sys
import zipfile

root = sys.argv[1]
out_path = sys.argv[2]

EXCLUDED_DIRS = {'node_modules', '.next', 'dist', '.git', '.expo', 'coverage'}
EXCLUDED_REL_PATHS = {'backend/uploads'}
EXCLUDED_FILES = {'.env', '.env.local', '.DS_Store'}

file_count = 0
with zipfile.ZipFile(out_path, 'w', zipfile.ZIP_DEFLATED) as zf:
    for dirpath, dirnames, filenames in os.walk(root):
        rel_dir = os.path.relpath(dirpath, root).replace('\\', '/')
        dirnames[:] = [
            d for d in dirnames
            if d not in EXCLUDED_DIRS
            and (f"{rel_dir}/{d}" if rel_dir != '.' else d) not in EXCLUDED_REL_PATHS
        ]
        for filename in filenames:
            if filename in EXCLUDED_FILES or filename.endswith('.log'):
                continue
            full_path = os.path.join(dirpath, filename)
            rel_path = os.path.relpath(full_path, root)
            zf.write(full_path, os.path.join('jubaconnect', rel_path))
            file_count += 1

size_mb = os.path.getsize(out_path) / (1024 * 1024)
print(f"✅ Saved to {out_path} ({file_count} files, {size_mb:.2f} MB)")
PYEOF
