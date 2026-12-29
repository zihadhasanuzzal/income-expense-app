#!/bin/bash
# Builds AyBey.apk without Gradle. Needs JDK 17+, Android build-tools 35 (BT), platform 35 android.jar (AJ) and libs/.
# DEBUG=1 makes a test build. GS=path picks another google-services.json.
set -e
cd "$(dirname "$0")"; BT=${BT:-/home/claude/sdk/android-15}; AJ=${AJ:-/home/claude/sdk/android-35/android.jar}; OUT=${OUT:-AyBey.apk}; export JAVA_TOOL_OPTIONS= _JAVA_OPTIONS=; S=app/src/main
rm -rf out; mkdir -p out/gen out/cls out/lib out/flat; cp -r $S/assets out/assets; [ -n "$GS" ] && cp "$GS" out/assets/google-services.json
VC=$(grep -oE 'versionCode [0-9]+' app/build.gradle | cut -d' ' -f2); VN=$(grep versionName app/build.gradle | cut -d"'" -f2)
J=$(ls libs/*.jar); PK=""; for a in libs/*.aar; do n=$(basename $a .aar); mkdir -p out/lib/$n; unzip -q -o $a -d out/lib/$n; [ -s out/lib/$n/classes.jar ] && J="$J out/lib/$n/classes.jar"; J="$J $(ls out/lib/$n/libs/*.jar 2>/dev/null || true)"; if [ -d out/lib/$n/res ] && [ -n "$(find out/lib/$n/res -type f)" ]; then $BT/aapt2 compile --dir out/lib/$n/res -o out/flat/$n.zip; fi
  if [ -s out/lib/$n/R.txt ]; then p=$(grep -oE 'package="[^"]+"' out/lib/$n/AndroidManifest.xml | head -1 | cut -d'"' -f2); PK="$PK${PK:+:}$p"; fi; done
$BT/aapt2 compile --dir $S/res -o out/res.zip; D=""; R=--release; X=""; [ -n "$DEBUG" ] && { D=--debug-mode; R=--debug; X='android:usesCleartextTraffic="true" '; }
sed -e "s/<manifest /<manifest package=\"com.uzzi.aybey\" /" -e "s/<application /<application $X/" -e 's#</application>#<activity android:name="com.google.android.gms.auth.api.signin.internal.SignInHubActivity" android:excludeFromRecents="true" android:exported="false" android:theme="@android:style/Theme.Translucent.NoTitleBar"/><activity android:name="com.google.android.gms.common.api.GoogleApiActivity" android:theme="@android:style/Theme.Translucent.NoTitleBar" android:exported="false"/><meta-data android:name="com.google.android.gms.version" android:value="@integer/google_play_services_version"/></application>#' $S/AndroidManifest.xml > out/M.xml
$BT/aapt2 link $D -o out/a.apk -I $AJ --manifest out/M.xml --min-sdk-version 26 --target-sdk-version 34 --version-code $VC --version-name $VN --java out/gen -A out/assets --auto-add-overlay --extra-packages "$PK" $(for z in out/flat/*.zip; do echo -R $z; done) -R out/res.zip
javac -nowarn -Xlint:-options -source 11 -target 11 -classpath $AJ:$(echo $J | tr ' ' ':') -d out/cls $(find $S/java out/gen -name '*.java') 2>&1 | grep -v '^Note\|^Picked' || true
$BT/d8 $R --min-api 26 --lib $AJ --output out $(find out/cls -name '*.class') $J
(cd out && zip -q -j a.apk classes*.dex); $BT/zipalign -f 4 out/a.apk out/b.apk; P=$(grep -i storePassword signing/signing.properties | cut -d= -f2 | tr -d ' \r')
$BT/apksigner sign --ks signing/aybey.p12 --ks-type PKCS12 --ks-key-alias aybey --ks-pass pass:"$P" --key-pass pass:"$P" --out "$OUT" out/b.apk; rm -f "$OUT.idsig"; ls -la "$OUT"
