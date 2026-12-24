#!/bin/bash
# Xcode Cloud runs this after cloning. It adds the two things the build needs that are not in git:
# the signing settings and the web build. Set APP_BUNDLE_ID and APP_TEAM_ID on the workflow.
set -euo pipefail
: "${APP_BUNDLE_ID:?Set APP_BUNDLE_ID in the Xcode Cloud workflow}"
: "${APP_TEAM_ID:?Set APP_TEAM_ID in the Xcode Cloud workflow}"

NODE_VERSION=22.12.0
NVM_VERSION=v0.40.3

cd "$(dirname "$0")/../.."
cat > ios/Local.xcconfig <<CONFIG
PRODUCT_BUNDLE_IDENTIFIER = $APP_BUNDLE_ID
DEVELOPMENT_TEAM = $APP_TEAM_ID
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
