#!/usr/bin/env bash
# Builds Labelled.apk without Android Studio or Gradle.
# Needs: aapt, dalvik-exchange (dx), zipalign, apksigner, a JDK and android.jar (API 23+).
# Ubuntu/Debian: sudo apt install aapt apksigner zipalign dalvik-exchange android-sdk-platform-23 default-jdk-headless
set -euo pipefail
cd "$(dirname "$0")"
SDK_JAR="${ANDROID_JAR:-/usr/lib/android-sdk/platforms/android-23/android.jar}"
KS="${LABELLED_KEYSTORE:-$HOME/.labelled-android.keystore}"
rm -rf build && mkdir -p build/gen build/classes
aapt package -f -m -J build/gen -M AndroidManifest.xml -S res -I "$SDK_JAR" -F build/app.unsigned.apk
javac -nowarn -source 8 -target 8 -bootclasspath "$SDK_JAR" -d build/classes \
  build/gen/app/labelled/phone/R.java src/app/labelled/phone/MainActivity.java
dalvik-exchange --dex --min-sdk-version=23 --output=build/classes.dex build/classes
(cd build && aapt add app.unsigned.apk classes.dex >/dev/null)
zipalign -f -p 4 build/app.unsigned.apk build/app.aligned.apk
if [ ! -f "$KS" ]; then
  keytool -genkeypair -keystore "$KS" -storepass labelled -keypass labelled -alias labelled \
    -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Labelled, O=Labelled team, C=IN" >/dev/null 2>&1
fi
apksigner sign --ks "$KS" --ks-pass pass:labelled --key-pass pass:labelled --ks-key-alias labelled \
  --min-sdk-version 23 --out build/Labelled.apk build/app.aligned.apk
apksigner verify --print-certs build/Labelled.apk | head -2
echo "Built: $(pwd)/build/Labelled.apk"
