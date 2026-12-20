set -e
cd "$(dirname "$0")"
app=Pulse.app
osacompile -l JavaScript -s -o "$app" Pulse.js
cp monitor.sh "$app/Contents/Resources/"
f="$app/Contents/Info.plist"
plutil -replace CFBundleIdentifier -string local.pulsebar.monitor "$f"
plutil -replace LSUIElement -bool true "$f"
for key in $(plutil -p "$f" | awk -F'"' '/UsageDescription/{print $2}'); do plutil -remove "$key" "$f"; done
codesign --force --sign - "$app"
