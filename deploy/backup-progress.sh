#!/usr/bin/env bash
set -euo pipefail
source=/opt/hongzhong-trainer/data/progress.json
destination=/var/backups/hongzhong-trainer
mkdir -p "$destination"
if [[ -f "$source" ]]; then
  install -m 600 "$source" "$destination/progress-$(date +%F-%H%M%S).json"
  find "$destination" -type f -name 'progress-*.json' -mtime +14 -delete
fi
