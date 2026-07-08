#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/var/www/kiro-account-pool}"
LOG_FILE="${APP_DIR}/data/update.log"
LOCK_FILE="${APP_DIR}/data/update.lock"
BRANCH="${UPDATE_BRANCH:-main}"

mkdir -p "${APP_DIR}/data"
exec > >(tee -a "${LOG_FILE}") 2>&1

echo "==> Update started at $(date -Is)"

if [ -f "${LOCK_FILE}" ]; then
  echo "Update already running."
  exit 1
fi
trap 'rm -f "${LOCK_FILE}"' EXIT
touch "${LOCK_FILE}"

cd "${APP_DIR}"

echo "==> Current version"
cat version.json || true

echo "==> Fetch origin ${BRANCH}"
git fetch origin "${BRANCH}"

echo "==> Reset to origin/${BRANCH}"
git reset --hard "origin/${BRANCH}"

echo "==> New version"
cat version.json || true

echo "==> Docker compose build + restart"
docker compose up -d --build

echo "==> Docker compose status"
docker compose ps

echo "==> Backend logs tail"
docker compose logs --tail=80 backend || true

echo "==> Frontend logs tail"
docker compose logs --tail=80 frontend || true

echo "==> Update finished at $(date -Is)"
