#!/bin/bash
set -euo pipefail
cd "$(dirname "$0")/.."
export ANDROID_HOME="${ANDROID_HOME:-$HOME/Library/Android/sdk}"
if [[ -z "${JAVA_HOME:-}" && -d /opt/homebrew/opt/openjdk@21 ]]; then
 export JAVA_HOME=/opt/homebrew/opt/openjdk@21/libexec/openjdk.jdk/Contents/Home
fi
export PATH="$JAVA_HOME/bin:$ANDROID_HOME/build-tools/37.0.0:$PATH"
jar="$ANDROID_HOME/platforms/android-37.0/android.jar"
out=android/build
apk="$PWD/Attendance-2.0.0.apk"
mkdir -p "$out"
work=$(mktemp -d "$PWD/$out/pack.XXXXXX")
mkdir -p "$work"/{classes,dex,assets,res/drawable-nodpi}
npm run typecheck
./node_modules/.bin/vite build --mode apk --outDir "$work/assets/web"
cp THIRD_PARTY.md "$work/assets/"
cp -R android/res/. "$work/res/"
node --input-type=module - "$work/res/drawable-nodpi/launcher_foreground.png" <<'JS'
import sharp from 'sharp'
import fs from 'node:fs'
const icon=fs.readFileSync('public/mark.svg','utf8').replace(/<rect width="512".*\n<circle cx="238".*\n/,'')
await sharp(Buffer.from(icon)).resize(365).extend({top:73,right:73,bottom:74,left:74,background:'#00000000'}).png().toFile(process.argv[2])
JS
aapt2 compile --dir "$work/res" -o "$work/res.zip"
aapt2 link -I "$jar" --manifest android/AndroidManifest.xml -A "$work/assets" -o "$work/journal.apk" "$work/res.zip"
javac --release 11 -encoding UTF-8 -classpath "$jar" -d "$work/classes" android/src/JournalActivity.java
d8 --min-api 26 --lib "$jar" --output "$work/dex" "$work"/classes/io/github/bluechernika/classjournal/*.class
(cd "$work/dex" && zip -q "$work/journal.apk" classes.dex)
zipalign -f -p 4 "$work/journal.apk" "$work/aligned.apk"
umask 077
keys="$PWD/.private/android-signing"
mkdir -p "$keys"
if [[ ! -e "$keys/release.p12" && ! -e "$keys/password" ]]; then
 openssl rand -hex 32 > "$keys/password"
 keytool -genkeypair -storetype PKCS12 -keystore "$keys/release.p12" -storepass:file "$keys/password" -alias journal -keyalg RSA -keysize 3072 -validity 12000 -dname "CN=Class Journal, O=BlueChernika"
fi
apksigner sign --ks "$keys/release.p12" --ks-pass "file:$keys/password" --ks-key-alias journal --v4-signing-enabled false --out "$work/verified.apk" "$work/aligned.apk"
apksigner verify --verbose --print-certs "$work/verified.apk"
zipalign -c 4 "$work/verified.apk"
cp "$work/verified.apk" "$apk"
shasum -a 256 "$apk"
