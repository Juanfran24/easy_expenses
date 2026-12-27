param(
    [string]$Sdk = "$env:LOCALAPPDATA/Android/Sdk",
    [string]$Jdk = $env:JAVA_HOME
)

$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
if (!$Jdk) { throw 'Indica el JDK con -Jdk o JAVA_HOME.' }
$env:JAVA_HOME = $Jdk
$tools = Join-Path $Sdk 'build-tools/35.0.0'
$android = Join-Path $Sdk 'platforms/android-35/android.jar'
$output = Join-Path "$env:LOCALAPPDATA/Temp/opencode" "ee-bank-push-$([guid]::NewGuid().ToString('N'))"
$classes = Join-Path $output 'classes'
$tests = Join-Path $output 'tests'
$dex = Join-Path $output 'dex'
New-Item -ItemType Directory -Force $classes,$tests,$dex | Out-Null

$fields = Join-Path $PSScriptRoot 'PushFields.java'
$test = Join-Path $PSScriptRoot 'PushFieldsTest.java'
& "$Jdk/bin/javac.exe" -encoding UTF-8 --release 17 -d $tests $fields $test
& "$Jdk/bin/java.exe" -cp $tests qa.easyexpenses.bankpush.PushFieldsTest

& "$Jdk/bin/javac.exe" -encoding UTF-8 --release 17 -cp $android -d $classes $fields `
    (Join-Path $PSScriptRoot 'ProbeActivity.java') (Join-Path $PSScriptRoot 'ProbeListener.java')
$classFiles = (Get-ChildItem -LiteralPath $classes -Recurse -Filter '*.class').FullName
& "$tools/d8.bat" --lib $android --min-api 33 --output $dex $classFiles
$unsigned = Join-Path $output 'unsigned.apk'
$aligned = Join-Path $output 'aligned.apk'
$apk = Join-Path $output 'EasyExpenses-BankPush-QA.apk'
$keystore = Join-Path $output 'qa.jks'
& "$tools/aapt2.exe" link -I $android --manifest (Join-Path $PSScriptRoot 'AndroidManifest.xml') -o $unsigned
& "$Jdk/bin/jar.exe" uf $unsigned -C $dex classes.dex
& "$tools/zipalign.exe" -f 4 $unsigned $aligned
& "$Jdk/bin/keytool.exe" -genkeypair -keystore $keystore -storepass android -keypass android `
    -alias probe -keyalg RSA -dname 'CN=Easy Expenses Push QA' -validity 90
& "$tools/apksigner.bat" sign --ks $keystore --ks-pass pass:android --out $apk $aligned
& "$tools/apksigner.bat" verify $apk
$package = & "$tools/aapt.exe" dump badging $apk
if (!($package -match "^package: name='qa.easyexpenses.bankpush'") -or ($package -match '^uses-permission:')) {
    throw 'Se esperaba el APK aislado de diagnóstico sin permisos solicitados.'
}
Get-FileHash -LiteralPath $apk -Algorithm SHA256
