#!/usr/bin/env bash
# Stage a tracked release for the VPS. Run from Git Bash on the development PC:
#   bash deploy/publish-vps.sh HEAD
# It deliberately stops before sudo so the VPS password is entered only in the
# user's terminal, never in this script or a log.
set -euo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
cd "$ROOT"
HOST=${VPS_SSH_HOST:-hongzhong-trainer-vps}
COMMIT=${1:-HEAD}
SHORT=$(git rev-parse --short "$COMMIT")
ARCHIVE="/tmp/hongzhong-trainer-${SHORT}.tar.gz"
REMOTE_ARCHIVE="/tmp/hongzhong-trainer-${SHORT}.tar.gz"
REMOTE_INSTALL="/tmp/hongzhong-trainer-install-${SHORT}.sh"

rm -f "$ARCHIVE"
git archive --format=tar.gz --output="$ARCHIVE" "$COMMIT"
HASH=$(sha256sum "$ARCHIVE" | awk '{print $1}')

printf 'Staging commit %s (%s) to %s\n' "$SHORT" "$HASH" "$HOST"
scp "$ARCHIVE" "$HOST:$REMOTE_ARCHIVE"
scp "$ROOT/deploy/install-vps-release.sh" "$HOST:$REMOTE_INSTALL"
ssh "$HOST" "chmod 700 '$REMOTE_INSTALL'; sha256sum '$REMOTE_ARCHIVE'"

printf '\nThe release is staged, but not installed. Run this command in the same terminal,\nthen enter the VPS sudo password at the prompt:\n\n'
printf 'ssh -tt %s "sudo bash %s %s %s %s %s"\n' "$HOST" "$REMOTE_INSTALL" "$REMOTE_ARCHIVE" "$HASH" \
  "/opt/hongzhong-trainer" "$SHORT"
printf '\nThe installer backs up data/progress.json before changing application files.\n'
