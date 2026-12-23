$ErrorActionPreference = "Stop"

$ROOT = Split-Path -Parent $MyInvocation.MyCommand.Path
$SDK = "$env:LOCALAPPDATA\Android\Sdk"
$BT = "$SDK\build-tools\36.0.0"
$PLATFORM = "$SDK\platforms\android-36\android.jar"
$BUILD = "$ROOT\build"
$DIST = "$ROOT\dist"
$KEYSTORE = "$ROOT\pushpak-debug.keystore"

if (Test-Path $BUILD) { Remove-Item $BUILD -Recurse -Force }
New-Item -ItemType Directory -Force -Path "$BUILD\gen", "$BUILD\classes", "$BUILD\dex", "$BUILD\res-compiled", $DIST | Out-Null

Write-Host "1/6 Compiling resources with aapt2..."
& "$BT\aapt2.exe" compile --dir "$ROOT\res" -o "$BUILD\res-compiled\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 compile failed" }

Write-Host "2/6 Linking APK & generating R.java..."
& "$BT\aapt2.exe" link `
    -o "$BUILD\unsigned.apk" `
    -I $PLATFORM `
    --manifest "$ROOT\AndroidManifest.xml" `
    --java "$BUILD\gen" `
    --auto-add-overlay `
    "$BUILD\res-compiled\res.zip"
if ($LASTEXITCODE -ne 0) { throw "aapt2 link failed" }

Write-Host "3/6 Compiling Java sources..."
$javaFiles = Get-ChildItem -Path "$ROOT\src", "$BUILD\gen" -Filter "*.java" -Recurse | Select-Object -ExpandProperty FullName
javac -encoding UTF-8 --release 11 -cp $PLATFORM -d "$BUILD\classes" $javaFiles
if ($LASTEXITCODE -ne 0) { throw "javac failed" }

Write-Host "4/6 Dexing bytecode with d8..."
$classFiles = Get-ChildItem -Path "$BUILD\classes" -Filter "*.class" -Recurse | Select-Object -ExpandProperty FullName
& "$BT\d8.bat" --lib $PLATFORM --min-api 24 --output "$BUILD\dex" $classFiles
if ($LASTEXITCODE -ne 0) { throw "d8 failed" }

Write-Host "5/6 Packaging classes.dex into APK & zipaligning..."
Add-Type -AssemblyName System.IO.Compression
Add-Type -AssemblyName System.IO.Compression.FileSystem
$zip = [System.IO.Compression.ZipFile]::Open("$BUILD\unsigned.apk", [System.IO.Compression.ZipArchiveMode]::Update)
[System.IO.Compression.ZipFileExtensions]::CreateEntryFromFile($zip, "$BUILD\dex\classes.dex", "classes.dex") | Out-Null
$zip.Dispose()

& "$BT\zipalign.exe" -f -p 4 "$BUILD\unsigned.apk" "$BUILD\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "zipalign failed" }

Write-Host "6/6 Signing APK..."
if (!(Test-Path $KEYSTORE)) {
    keytool -genkeypair -v -keystore $KEYSTORE -storepass android -alias pushpakdebug -keypass android -keyalg RSA -keysize 2048 -validity 10000 -dname "CN=Golden Bird Hotel Pushpak,O=Pushpak,C=IN" | Out-Null
}
& "$BT\apksigner.bat" sign --ks $KEYSTORE --ks-pass pass:android --key-pass pass:android --out "$DIST\PushpakAdmin.apk" "$BUILD\aligned.apk"
if ($LASTEXITCODE -ne 0) { throw "apksigner failed" }

$apk = Get-Item "$DIST\PushpakAdmin.apk"
Write-Host "SUCCESS: $($apk.FullName) ($([Math]::Round($apk.Length / 1KB, 1)) KB)"
