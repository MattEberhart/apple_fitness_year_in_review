#!/bin/bash
# Xcode Cloud runs this after cloning. It adds the two things the build needs that are not in git:
# the signing settings and the web build. Xcode Cloud provides both IDs; set APP_BUNDLE_ID or
# APP_TEAM_ID on the workflow to override them.
set -euo pipefail
bundle_id="${APP_BUNDLE_ID:-${CI_BUNDLE_ID:?}}"
team_id="${APP_TEAM_ID:-${CI_TEAM_ID:?}}"

NODE_VERSION=22.12.0
NVM_VERSION=v0.40.3

cd "$(dirname "$0")/../.."
cat > ios/Local.xcconfig <<CONFIG
PRODUCT_BUNDLE_IDENTIFIER = $bundle_id
DEVELOPMENT_TEAM = $team_id
CONFIG

export NVM_DIR="$HOME/.nvm"
git clone --quiet --depth 1 --branch "$NVM_VERSION" https://github.com/nvm-sh/nvm.git "$NVM_DIR"
set +u
. "$NVM_DIR/nvm.sh" --no-use
nvm install "$NODE_VERSION"
set -u

npm ci --no-audit --no-fund
npm test
npm run build:ios
