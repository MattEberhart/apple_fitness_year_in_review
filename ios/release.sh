#!/bin/bash
# Builds the app and uploads it to App Store Connect, where it appears in TestFlight.
# Needs ios/Local.xcconfig and an App Store Connect API key:
#   ASC_KEY_ID=... ASC_ISSUER_ID=... ASC_KEY_PATH=/path/to/AuthKey_....p8 ios/release.sh
set -euo pipefail
cd "$(dirname "$0")/.."
: "${ASC_KEY_ID:?}" "${ASC_ISSUER_ID:?}" "${ASC_KEY_PATH:?}"
[[ -f ios/Local.xcconfig ]] || { echo "Create ios/Local.xcconfig first. See ios/Local.example.xcconfig."; exit 1; }
team=$(sed -n 's/^DEVELOPMENT_TEAM *= *//p' ios/Local.xcconfig)
auth=(-allowProvisioningUpdates -authenticationKeyPath "$ASC_KEY_PATH"
  -authenticationKeyID "$ASC_KEY_ID" -authenticationKeyIssuerID "$ASC_ISSUER_ID")

npm ci
npm test
npm run build:ios
rm -rf ios/build/VictoryLap.xcarchive ios/build/export
xcodebuild archive -quiet -project ios/VictoryLap.xcodeproj -scheme VictoryLap \
  -destination 'generic/platform=iOS' -archivePath ios/build/VictoryLap.xcarchive \
  CURRENT_PROJECT_VERSION="$(date -u +%y%m%d%H%M)" "${auth[@]}"

options=ios/build/ExportOptions.plist
rm -f "$options"
plutil -create xml1 "$options"
plutil -insert method -string app-store-connect "$options"
plutil -insert destination -string upload "$options"
plutil -insert signingStyle -string automatic "$options"
plutil -insert teamID -string "$team" "$options"
xcodebuild -exportArchive -archivePath ios/build/VictoryLap.xcarchive \
  -exportPath ios/build/export -exportOptionsPlist "$options" "${auth[@]}"
