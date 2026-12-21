#!/usr/bin/env bash
# Construit QCM-CEP.apk sans Gradle.
# Besoin, sur dl.google.com : build-tools 34 (BT=dossier), platform android-34 (JAR=android.jar)
# et un r8 récent (R8=r8-x.jar, Google Maven) : le d8 des build-tools 34 plante sur les classes du JDK 21.
set -euo pipefail
cd "$(dirname "$0")"
: "${BT:?BT = dossier build-tools}" "${JAR:?JAR = chemin de android.jar}" "${R8:?R8 = chemin de r8.jar}"

python3 - <<'PY'
import json
qs = json.load(open("assets/questions.json", encoding="utf-8"))
for i, q in enumerate(qs):
    assert set(q) == {"c", "s", "q", "o"}, (i, q)
    assert len(q["o"]) == 4 and len(set(q["o"])) == 4, (i, q["q"])
    assert all(x.strip() for x in [q["c"], q["q"], *q["o"]]), (i, q)
print(len(qs), "questions OK")
PY

rm -rf build && mkdir -p build/gen build/classes
"$BT/aapt2" compile --dir res -o build/res.zip
"$BT/aapt2" link -o build/unsigned.apk -I "$JAR" --manifest AndroidManifest.xml -A assets \
  --min-sdk-version 29 --target-sdk-version 34 --java build/gen build/res.zip
javac -Xlint:-options -source 8 -target 8 -bootclasspath "$JAR:$BT/core-lambda-stubs.jar" -d build/classes \
  build/gen/ch/cep/qcm/R.java $(find src -name '*.java')
java -cp "$R8" com.android.tools.r8.D8 --min-api 29 --lib "$JAR" --output build $(find build/classes -name '*.class')
(cd build && zip -q unsigned.apk classes.dex)
"$BT/zipalign" -f -p 4 build/unsigned.apk build/aligned.apk
# La clé reste hors du dépôt. Une mise à jour signée avec une autre clé oblige à désinstaller d'abord.
KS="${KS:-$HOME/.cep-qcm.keystore}"
[ -f "$KS" ] || keytool -genkeypair -keystore "$KS" -storepass cepqcm -keypass cepqcm -alias cep \
  -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=QCM CEP"
"$BT/apksigner" sign --ks "$KS" --ks-pass pass:cepqcm --out QCM-CEP.apk build/aligned.apk
"$BT/apksigner" verify QCM-CEP.apk && ls -l QCM-CEP.apk
