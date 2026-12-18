#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."
sdk="${ANDROID_HOME:?Set ANDROID_HOME to the Android SDK directory}"
android="$sdk/platforms/android-35/android.jar"
export PATH="$sdk/build-tools/35.0.0:$PATH"
signing="${1:-../.audio-transcription-signing}"
work=$(mktemp -d)
trap 'rm -rf "$work"' EXIT
mkdir "$work/classes"

aapt2 compile --dir android/res -o "$work/res.zip"
aapt2 link -I "$android" -A web --manifest android/AndroidManifest.xml -0 onnx -0 wasm \
  -o "$work/app.apk" "$work/res.zip"
javac --release 8 -classpath "$android" -d "$work/classes" android/MainActivity.java
d8 --min-api 26 --lib "$android" --output "$work" "$work"/classes/io/github/manik5/audiotranscription/*.class
zip -qj "$work/app.apk" "$work/classes.dex"
zipalign 4 "$work/app.apk" "$work/aligned.apk"
apksigner sign --key "$signing/app.pk8" --cert "$signing/app.pem" --v4-signing-enabled false \
  --out "$work/signed.apk" "$work/aligned.apk"
apksigner verify --verbose "$work/signed.apk"
cp "$work/signed.apk" AudioTranscription.apk
