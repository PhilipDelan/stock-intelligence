#!/usr/bin/env bash
set -euo pipefail
destination=${1:?Pfad zum Daten-Worktree erforderlich}
git -C "$destination" add -- state.json
if ! git -C "$destination" diff --cached --quiet; then
  git -C "$destination" -c user.name='github-actions[bot]' \
    -c user.email='41898282+github-actions[bot]@users.noreply.github.com' \
    commit -qm 'Analysestand sichern'
  # A concurrent external edit rejects this push. Never overwrite the remote archive.
  revision=$(git -C "$destination" rev-parse HEAD)
  git push origin "$revision:refs/heads/analysis-data"
fi
