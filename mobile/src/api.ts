import * as SecureStore from "expo-secure-store";
import Constants from "expo-constants";
import { digestStringAsync, CryptoDigestAlgorithm } from "expo-crypto";
import { File, UploadType } from "expo-file-system";
import { validateMediaFile } from "./mediaFile";

import type { Attachment, State } from "./types";
const host = Constants.expoConfig?.hostUri?.split(":")[0];
export const API_BASE = (
  process.env.EXPO_PUBLIC_API_URL ||
  (host ? `http://${host}:5173` : "http://127.0.0.1:5173")
).replace(/\/$/, "");

let token = "";
export function authHeaders(): Record<string, string> {
  return token ? { Authorization: `Bearer ${token}` } : {};
}
export async function api<T = any>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const response = await fetch(`${API_BASE}/api${path}`, {
    ...options,
    credentials: "omit",
    headers: {
      "x-xinqing-client": "mobile",
      "Content-Type": "application/json",
      ...authHeaders(),
      ...options.headers,
    },
    signal: options.signal || AbortSignal.timeout(120000),
  }).catch(() => {
    throw new Error("服务繁忙，请稍后再试");
  });
  if ([408, 429].includes(response.status) || response.status >= 500)
    throw new Error("服务繁忙，请稍后再试");
  const body = await response
    .json()
    .catch(() => ({ error: "服务繁忙，请稍后再试" }));
  if (!response.ok) throw new Error(body.error || "这次操作没有完成");
  return body;
}
export async function initialize(): Promise<State> {
  if (!__DEV__ && !API_BASE.startsWith("https://"))
    throw new Error("正式版本需要配置 HTTPS 服务。");
  const key =
    "xinqing." +
    (await digestStringAsync(CryptoDigestAlgorithm.SHA256, API_BASE));
  try {
    token = (await SecureStore.getItemAsync(key)) || "";
  } catch {
    throw new Error("暂时无法读取本机账户，请重新打开应用后再试。");
  }
  if (!token) {
    const session = await api("/session", { method: "POST", body: "{}" });
    if (!session.token) throw new Error("暂时无法建立安全连接，请重试。");
    token = session.token;
    await SecureStore.setItemAsync(key, token, {
      keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
    });
  }
  return api<State>("/state");
}
export function mediaSource(url: string) {
  if (!/^\/api\/media\/[0-9a-f-]{36}$/.test(url)) return { uri: "" };
  return { uri: API_BASE + url, headers: authHeaders() };
}
export const patch = (path: string, body: unknown) =>
  api(path, { method: "PATCH", body: JSON.stringify(body) });
export const post = (path: string, body: unknown = {}) =>
  api(path, { method: "POST", body: JSON.stringify(body) });

export async function saveNote(
  fields: Record<string, string>,
  attachment: Attachment | null,
) {
  if (!attachment) {
    await post("/notes", fields);
    return;
  }
  // Expo fetch doesn't accept RN URI parts. Stream the file from native storage.
  const file = new File(attachment.uri);
  const media = await validateMediaFile(file, attachment.type, attachment.mimeType, attachment.name);
  const response = await file
    .upload(`${API_BASE}/api/notes`, {
      uploadType: UploadType.MULTIPART,
      fieldName: "file",
      mimeType: media.mimeType,
      parameters: fields,
      headers: { "x-xinqing-client": "mobile", ...authHeaders() },
      signal: AbortSignal.timeout(120000),
    })
    .catch(() => {
      throw new Error("服务繁忙，请稍后再试");
    });
  if ([408, 429].includes(response.status) || response.status >= 500)
    throw new Error("服务繁忙，请稍后再试");
  if (response.status !== 201) {
    let message;
    try {
      message = JSON.parse(response.body).error;
    } catch {
      // A proxy may return an HTML error page.
    }
    throw new Error(message || "服务繁忙，请稍后再试");
  }
}
