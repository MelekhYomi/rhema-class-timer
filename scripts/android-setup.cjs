// Android-only tweaks applied after `cap sync android`. Safe to run repeatedly.
//  - copies the bell sounds into res/raw so scheduled notifications can play them
//    ("final" is a Java keyword, so raw resources are prefixed with bell_)
//  - adds the permissions needed for on-time bells with the screen locked
const fs = require("fs");
const path = require("path");

const root = path.join(__dirname, "..");
const res = path.join(root, "android", "app", "src", "main", "res");
const raw = path.join(res, "raw");

fs.mkdirSync(raw, { recursive: true });
for (const name of ["warning", "final"]) {
  fs.copyFileSync(path.join(root, "public", "sounds", `${name}.mp3`), path.join(raw, `bell_${name}.mp3`));
}

const manifestPath = path.join(root, "android", "app", "src", "main", "AndroidManifest.xml");
let manifest = fs.readFileSync(manifestPath, "utf8");
const permissions = [
  "android.permission.POST_NOTIFICATIONS",
  "android.permission.SCHEDULE_EXACT_ALARM",
  // Granted automatically to alarm-clock style apps on Android 13+, so bells
  // are exact without the user digging through settings.
  "android.permission.USE_EXACT_ALARM",
  "android.permission.WAKE_LOCK",
  "android.permission.RECEIVE_BOOT_COMPLETED",
];
for (const p of permissions) {
  if (!manifest.includes(`"${p}"`)) {
    manifest = manifest.replace("</manifest>", `    <uses-permission android:name="${p}" />\n</manifest>`);
  }
}
fs.writeFileSync(manifestPath, manifest);

// Keep the APK's version in step with package.json. Capacitor does not copy the
// npm version into Gradle, so without this the installed app keeps reporting an
// old versionName and the in-app "Check for updates" offers the same release
// forever. versionCode is derived from the same semver so it always increases.
const pkg = JSON.parse(fs.readFileSync(path.join(root, "package.json"), "utf8"));
const semver = String(pkg.version)
  .split(/[.+-]/)
  .slice(0, 3)
  .map((part) => parseInt(part, 10) || 0);
const versionName = semver.join(".");
const versionCode = Math.max(1, semver[0] * 10000 + semver[1] * 100 + semver[2]);

const gradlePath = path.join(root, "android", "app", "build.gradle");
let gradle = fs.readFileSync(gradlePath, "utf8");
const codeRe = /versionCode\s+\d+/;
const nameRe = /versionName\s+"[^"]*"/;
if (!codeRe.test(gradle) || !nameRe.test(gradle)) {
  console.warn("Could not find versionCode/versionName in android/app/build.gradle.");
} else {
  const updated = gradle
    .replace(codeRe, `versionCode ${versionCode}`)
    .replace(nameRe, `versionName "${versionName}"`);
  if (updated !== gradle) fs.writeFileSync(gradlePath, updated);
}
console.log(
  `Android setup applied: sounds in res/raw, permissions in manifest, version ${versionName} (${versionCode}).`
);
