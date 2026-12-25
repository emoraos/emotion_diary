import { spawn } from "node:child_process";
import { networkInterfaces } from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { startServer } from "../server/index.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const args = process.argv.slice(2);
const lan = args.includes("--lan");
const bundle = args.includes("--bundle");
const android = args.includes("--android");
const ios = args.includes("--ios");
const port = Number(process.env.PORT || 5173);
const extra = args.filter(
  (a) => !["--ios", "--android", "--lan", "--bundle"].includes(a),
);
function lanAddress() {
  const entries = Object.entries(networkInterfaces()).filter(
    ([name]) => !/^(utun|tun|bridge|docker|veth)/i.test(name),
  );
  const ip = entries
    .flatMap(([, items]) => items)
    .find((entry) => entry.family === "IPv4" && !entry.internal);
  if (!ip) throw new Error("没有找到局域网地址，请确认网络连接。");
  return ip.address;
}
const host = lan ? lanAddress() : "127.0.0.1";
const device = android && !lan ? "10.0.2.2" : host;
const configured = process.env.EXPO_PUBLIC_API_URL;
if (bundle && !configured)
  throw new Error("请先设置 EXPO_PUBLIC_API_URL 为完整服务的 HTTPS 地址。");
const api = configured || "http://" + device + ":" + port;
const server = configured ? null : await startServer({ host, port });
if (server)
  console.log("心晴 API · " + api + (lan ? " · 仅在可信网络中使用" : ""));
const command = bundle
  ? ["export", "--platform", "ios", "--platform", "android"]
  : android
    ? ["run:android", ...extra]
    : ios
      ? ["run:ios", ...extra]
      : ["start", "--go", lan ? "--lan" : "--localhost", ...extra];
const env = {
  ...process.env,
  EXPO_PUBLIC_API_URL: api,
  EXPO_PUBLIC_PERSONAL: "0",
  APP_ENV: bundle ? "production" : "development",
};
for (const key of Object.keys(env)) {
  if (key.startsWith("FINNOX_")) delete env[key];
}
if (lan) env.REACT_NATIVE_PACKAGER_HOSTNAME = host;
const child = spawn(
  process.execPath,
  [path.join(root, "mobile/node_modules/expo/bin/cli"), ...command],
  {
    cwd: path.join(root, "mobile"),
    stdio: "inherit",
    env,
  },
);
let closing = false;
async function stop(code = 0) {
  if (closing) return;
  closing = true;
  child.kill("SIGTERM");
  await server?.close();
  process.exit(code);
}
child.on("exit", (code) => void stop(code ?? 0));
child.on("error", (error) => {
  console.error(error.message);
  void stop(1);
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.on(signal, () => void stop());
