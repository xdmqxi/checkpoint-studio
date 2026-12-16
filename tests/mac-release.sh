#!/bin/bash
# Check the actual disk image before prepare-release copies it into release-upload.
set -euo pipefail

version=$(node -p "require('./package.json').version")
image="release/Checkpoint-Studio-${version}-macOS-arm64.dmg"
hdiutil verify "$image"
volume=$(mktemp -d "${TMPDIR:-/tmp}/checkpoint-release.XXXXXXXX")
mounted=false
cleanup() {
  if [[ "$mounted" == true ]]; then
    hdiutil detach "$volume"
  fi
  rmdir "$volume" 2>/dev/null || true
}
trap cleanup EXIT
hdiutil attach -readonly -nobrowse -mountpoint "$volume" "$image"
mounted=true

app="$volume/Checkpoint Studio.app"
info="$app/Contents/Info.plist"
test "$(plutil -extract CFBundleShortVersionString raw -o - "$info")" = "$version"
test "$(plutil -extract CFBundleIdentifier raw -o - "$info")" = "studio.checkpoint.desktop"
codesign --verify --deep --strict --verbose=1 "$app"

# Keep the signed FFmpeg binary identical to its manifest and check it separately.
ffmpeg="$app/Contents/Resources/ffmpeg"
codesign --verify --strict "$ffmpeg/ffmpeg"
expected=$(node -p "require(process.argv[1]).sha256" "$ffmpeg/manifest.json")
test "$(shasum -a 256 "$ffmpeg/ffmpeg" | cut -d ' ' -f1)" = "$expected"
echo "Verified app and FFmpeg in $image"

# Only automate the GUI on the disposable macOS runner.
if [[ "${GITHUB_ACTIONS:-}" == true ]]; then
  CHECKPOINT_APP_PATH="$app/Contents/MacOS/Checkpoint Studio" \
    node tests/editor-checkpoints-smoke.mjs --packaged
fi
