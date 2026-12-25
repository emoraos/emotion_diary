import { execFileSync } from "node:child_process";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT;
if (!sdk) throw new Error("Set ANDROID_HOME to the Android SDK directory.");
const keys = path.resolve(
  process.env.DIARY_SIGNING_DIR ||
    path.join(os.homedir(), ".config/emotion_diary"),
);
const store = path.join(keys, "personal.p12");
const password = path.join(keys, "personal.password");
for (const file of [store, password]) fs.accessSync(file, fs.constants.R_OK);
const tools = path.join(sdk, "build-tools", "36.0.0");
const output = path.resolve(
  process.env.DIARY_OUTPUT || path.join(root, "release"),
);
const scratch = fs.realpathSync(
  fs.mkdtempSync(path.join(os.tmpdir(), "emotion-diary-")),
);
const mobile = path.join(scratch, "mobile");
const android = path.join(mobile, "android");
const env = {
  ...process.env,
  CI: "1",
  EXPO_NO_TELEMETRY: "1",
  EXPO_NO_DOTENV: "1",
  NODE_ENV: "production",
  APP_ENV: "production",
  EXPO_PUBLIC_PERSONAL: "1",
};
for (const name of Object.keys(env)) {
  if (
    /^(FINNOX_|DIARY_|EXPO_PUBLIC_)/.test(name) &&
    name !== "EXPO_PUBLIC_PERSONAL"
  )
    delete env[name];
}
function run(file, args, cwd = mobile) {
  execFileSync(file, args, { env, cwd, stdio: "inherit" });
}
try {
  for (const name of [
    "LICENSE",
    "THIRD_PARTY_NOTICES",
    "shared",
    "mobile/src",
    "mobile/assets",
    "mobile/App.tsx",
    "mobile/app.json",
    "mobile/app.config.ts",
    "mobile/metro.config.js",
    "mobile/package.json",
    "mobile/package-lock.json",
    "mobile/tsconfig.json",
  ]) {
    fs.cpSync(path.join(root, name), path.join(scratch, name), {
      recursive: true,
      filter: (source) => {
        const name = path.basename(source);
        return name !== ".DS_Store" && !name.startsWith("._");
      },
    });
  }
  run("npm", [
    "ci",
    "--include=dev",
    "--prefer-offline",
    "--no-audit",
    "--no-fund",
  ]);
  run(process.execPath, [
    "node_modules/expo/bin/cli",
    "prebuild",
    "--platform",
    "android",
    "--no-install",
  ]);
  run(
    "./gradlew",
    [
      ":app:assembleRelease",
      "-PreactNativeArchitectures=arm64-v8a",
      "--max-workers=4",
      ...(process.env.GRADLE_OFFLINE === "1" ? ["--offline"] : []),
    ],
    android,
  );
  const bundle = fs.readFileSync(
    path.join(
      android,
      "app/build/generated/assets/react/release/index.android.bundle",
    ),
  );
  for (const forbidden of [
    "/invites/",
    "/spaces/",
    "xinqing://join",
    "x-xinqing-client",
    "/hug",
    "/session",
  ]) {
    if (bundle.includes(forbidden))
      throw new Error(
        "Unexpected full edition code in personal build: " + forbidden,
      );
  }
  if (
    !bundle.includes("diary.personal.v1") ||
    !bundle.includes("api-t.emoraos.com")
  )
    throw new Error("Personal storage or Finnox is missing.");
  const unsigned = path.join(
    android,
    "app/build/outputs/apk/release/app-release-unsigned.apk",
  );
  const version = JSON.parse(fs.readFileSync(path.join(mobile, "app.json")))
    .expo.version;
  const name = "emotion_diary-v" + version + ".apk";
  const apk = path.join(scratch, name);
  const signer = path.join(tools, "apksigner");
  run(signer, [
    "sign",
    "--ks",
    store,
    "--ks-key-alias",
    "personal",
    "--ks-pass",
    "file:" + password,
    "--v4-signing-enabled",
    "false",
    "--out",
    apk,
    unsigned,
  ]);
  run(signer, ["verify", "--verbose", "--print-certs", apk]);
  const manifest = execFileSync(
    path.join(sdk, "cmdline-tools/latest/bin/apkanalyzer"),
    ["manifest", "print", apk],
    { encoding: "utf8" },
  );
  if (
    !manifest.includes('package="cn.xinqing.diary.personal"') ||
    !manifest.includes('android:usesCleartextTraffic="false"') ||
    !manifest.includes('android:allowBackup="false"') ||
    manifest
      .slice(manifest.indexOf("<application"))
      .includes("android.intent.category.BROWSABLE") ||
    /android:debuggable="true"|android.permission.(SYSTEM_ALERT_WINDOW|READ_EXTERNAL_STORAGE|WRITE_EXTERNAL_STORAGE|USE_BIOMETRIC|USE_FINGERPRINT|READ_MEDIA_)/.test(
      manifest,
    )
  )
    throw new Error(
      "Personal APK manifest does not match the distribution requirements.",
    );
  const libraries = execFileSync("unzip", ["-p", apk, "lib/*/*.so"], {
    maxBuffer: 256 * 1024 * 1024,
  });
  for (const prefix of [
    os.homedir(),
    scratch,
    path.join(os.tmpdir(), path.basename(scratch)),
  ]) {
    if (libraries.includes(prefix + "/"))
      throw new Error("Native libraries contain a local build path.");
  }
  fs.mkdirSync(output, { recursive: true });
  fs.copyFileSync(apk, path.join(output, name));
  console.log(path.join(output, name));
} finally {
  fs.rmSync(scratch, { recursive: true, force: true });
}
