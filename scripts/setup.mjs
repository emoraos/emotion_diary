import { execFileSync } from "node:child_process";
import { constants, copyFileSync, existsSync } from "node:fs";
import { homedir } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const [major, minor] = process.versions.node.split(".").map(Number);
const supported = (major === 22 && minor >= 13) || (major === 24 && minor >= 3) || major >= 26;
if (process.argv[2] === "--check-node") process.exit(supported ? 0 : 1);

const launcher = process.platform === "win32" ? ".\\scripts\\setup.cmd" : "bash scripts/setup.sh";
const start = process.platform === "win32" ? ".\\scripts\\start.cmd" : "bash scripts/start.sh";
const npm = process.env.npm_execpath;

function install(directory) {
  console.log("Installing " + (directory === root ? "server" : "mobile") + " dependencies ...");
  // Invoke the npm CLI through Node so Windows needs no shell wrapper.
  execFileSync(process.execPath, [npm, "ci", "--include=dev"], {
    cwd: directory,
    stdio: "inherit",
  });
}

function checkAndroid() {
  const defaultDir = process.platform === "darwin"
    ? path.join(homedir(), "Library/Android/sdk")
    : process.platform === "win32"
      ? path.join(process.env.LOCALAPPDATA || path.join(homedir(), "AppData/Local"), "Android/Sdk")
      : path.join(homedir(), "Android/Sdk");
  const sdk = process.env.ANDROID_HOME || process.env.ANDROID_SDK_ROOT || defaultDir;
  const missing = ["platform-tools", "build-tools/36.0.0", "ndk/27.1.12297006"]
    .filter((part) => !existsSync(path.join(sdk, part)));
  if (!["android-37", "android-37.0"].some((p) => existsSync(path.join(sdk, "platforms", p)))) {
    missing.push("Android SDK Platform 37");
  }
  if (missing.length) {
    console.warn("Android SDK Manager: check ANDROID_HOME or install " + missing.join(", "));
  }
  const javac = process.env.JAVA_HOME
    ? path.join(process.env.JAVA_HOME, "bin", process.platform === "win32" ? "javac.exe" : "javac")
    : "javac";
  try {
    const version = execFileSync(javac, ["-version"], { encoding: "utf8", stdio: "pipe" });
    if (!/^javac 21\b/.test(version)) console.warn("Android: select JDK 21 in JAVA_HOME.");
  } catch {
    console.warn("Android: install JDK 21 and set JAVA_HOME.");
  }
}

try {
  if (!supported || !npm) throw new Error("Run " + launcher + " from the project root.");
  install(root);
  install(path.join(root, "mobile"));
  try {
    copyFileSync(path.join(root, ".env.example"), path.join(root, ".env"), constants.COPYFILE_EXCL);
  } catch (error) {
    if (error.code !== "EEXIST") throw error;
    console.log("Keeping your existing .env.");
  }
  console.log("Dependencies installed. For media analysis, set FINNOX_API_TOKEN in .env.");
  checkAndroid();
  console.log("Start the API with " + start);
  console.log("For Android, start your emulator and run " + start + " android");
  if (process.platform === "darwin") console.log("For iOS, run " + start + " ios");
} catch (error) {
  console.error("Setup failed: " + error.message);
  process.exitCode = 1;
}
