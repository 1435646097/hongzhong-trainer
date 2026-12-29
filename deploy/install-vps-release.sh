#!/usr/bin/env bash
# Root-side installer used by deploy/publish-vps.sh. Do not run this directly
# unless the archive and its SHA-256 are supplied by the staging script.
set -euo pipefail

ARCHIVE=${1:?archive path required}
EXPECTED_HASH=${2:?archive SHA-256 required}
PROJECT=${3:-/opt/hongzhong-trainer}
SHORT_COMMIT=${4:-unknown}
BACKUP=/usr/local/sbin/hongzhong-backup-progress
SERVICE=hongzhong-trainer
STAGING=/tmp/hongzhong-trainer-release-$$

if [ "$(id -u)" -ne 0 ]; then
  echo 'This installer must run through sudo.' >&2
  exit 1
fi
[ -f "$ARCHIVE" ] || { echo "Missing archive: $ARCHIVE" >&2; exit 1; }
[ -x "$BACKUP" ] || { echo "Missing backup script: $BACKUP" >&2; exit 1; }
[ -d "$PROJECT" ] || { echo "Missing project: $PROJECT" >&2; exit 1; }

ACTUAL_HASH=$(sha256sum "$ARCHIVE" | awk '{print $1}')
[ "$ACTUAL_HASH" = "$EXPECTED_HASH" ] || {
  echo "Archive hash mismatch: expected $EXPECTED_HASH, got $ACTUAL_HASH" >&2
  exit 1
}

# The tracked release must never contain the live progress directory.
if tar -tzf "$ARCHIVE" | grep -Eq '(^|/)data(/|$)'; then
  echo 'Refusing an archive that contains data/.' >&2
  exit 1
fi

mkdir -p "$STAGING"
trap 'rm -rf "$STAGING"' EXIT
tar -xzf "$ARCHIVE" --no-same-owner -C "$STAGING"
[ -f "$STAGING/index.html" ] || { echo 'Release has no index.html.' >&2; exit 1; }
[ -f "$STAGING/package.json" ] || { echo 'Release has no package.json.' >&2; exit 1; }

printf 'Backing up live progress before deployment...\n'
"$BACKUP"

# The archive has no data/ or node_modules/, so this preserves the live save
# and installs only tracked application files. Old files are not removed.
cp -a "$STAGING"/. "$PROJECT"/
chown -R hongzhong:hongzhong "$PROJECT"

cd "$PROJECT"
/usr/bin/npm ci --omit=dev
/usr/bin/npm run build

grep -q '看本手牌形' index.html && grep -q '牌型变化训练' index.html || {
  echo 'Built page is missing a required practice feature marker.' >&2
  exit 1
}
systemctl restart "$SERVICE"
ready=0
for attempt in 1 2 3 4 5 6 7 8 9 10; do
  if systemctl is-active --quiet "$SERVICE" && \
    curl --fail --silent --show-error --max-time 3 http://127.0.0.1:8108/ 2>/dev/null | grep -q '看本手牌形'; then
    ready=1
    break
  fi
  sleep 1
done
if [ "$ready" -ne 1 ]; then
  systemctl status "$SERVICE" --no-pager
  echo 'Service did not become ready with the expected page.' >&2
  exit 1
fi

printf 'Deployment complete.\n'
printf 'commit marker: %s\n' "$SHORT_COMMIT"
printf 'progress: '
stat -c '%s bytes, modified %y' "$PROJECT/data/progress.json"
printf 'service: '
systemctl is-active "$SERVICE"
printf 'backup files:\n'
find /var/backups/hongzhong-trainer -maxdepth 2 -type f -printf '%TY-%Tm-%Td %TH:%TM:%TS %p\n' | sort | tail -5
rm -f "$ARCHIVE"
