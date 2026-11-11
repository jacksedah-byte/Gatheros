#!/usr/bin/env bash
set -euo pipefail

# Restore a Convex backup produced by .github/workflows/backup.yml.
#
# Usage:
#   CONVEX_DEPLOY_KEY=... BACKUP_PASSPHRASE=... \
#     CONFIRM_RESTORE=replace-all ./scripts/restore-convex-backup.sh backup.zip.gpg
#
# The target deployment is selected by CONVEX_DEPLOY_KEY. Point it at a
# disposable development deployment first. This command replaces every table,
# including auth data and file storage metadata.

if [[ $# -ne 1 ]]; then
  echo "Usage: $0 <backup.zip|backup.zip.gpg>" >&2
  exit 1
fi

if [[ "${CONFIRM_RESTORE:-}" != "replace-all" ]]; then
  echo "Refusing to restore without CONFIRM_RESTORE=replace-all." >&2
  echo "This operation deletes and replaces all existing deployment data." >&2
  exit 1
fi

backup="$1"
if [[ ! -f "$backup" ]]; then
  echo "Backup not found: $backup" >&2
  exit 1
fi

work_dir="$(mktemp -d)"
trap 'rm -rf "$work_dir"' EXIT

if [[ "$backup" == *.gpg ]]; then
  if [[ -z "${BACKUP_PASSPHRASE:-}" ]]; then
    echo "BACKUP_PASSPHRASE is required for an encrypted backup." >&2
    exit 1
  fi
  decrypted="$work_dir/backup.zip"
  gpg --batch --yes --decrypt \
    --passphrase "$BACKUP_PASSPHRASE" \
    --output "$decrypted" \
    "$backup"
  backup="$decrypted"
fi

echo "About to replace the target Convex deployment with: $backup"
echo "Target: ${CONVEX_DEPLOY_KEY:+deploy key supplied}${CONVEX_DEPLOY_KEY:-local deployment}"

bunx convex import --replace-all --yes "$backup"
echo "Restore complete. Verify auth, roles, record counts and file storage in the dashboard."
