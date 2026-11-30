#!/usr/bin/env bash
# Open the data-only branch alongside the checked-out application.
set -euo pipefail
destination=${1:?Pfad zum Daten-Worktree erforderlich}
branch=analysis-data
if git ls-remote --exit-code --heads origin "refs/heads/$branch" >/dev/null; then
  git fetch --no-tags --depth=1 origin "refs/heads/$branch"
  git worktree add --detach "$destination" FETCH_HEAD
  # Missing data on an established branch must never silently start a fresh history.
  test -s "$destination/state.json"
else
  code=$?
  if [[ $code != 2 ]]; then exit "$code"; fi
  git worktree add --orphan -b "$branch" "$destination"
fi
