import { File, UploadType } from "expo-file-system";
import * as SecureStore from "expo-secure-store";
import { readTask } from "../../shared/finnox.mjs";
import type { Analysis, MediaType } from "./types";
import { validateMediaFile } from "./mediaFile";

const credential = "diary.personal.finnox";
const endpoint = "https://api-t.emoraos.com:4443/v1/analyses";
export const hasKey = async () =>
  !!(await SecureStore.getItemAsync(credential));
export async function setKey(value: string) {
  if (!value) return SecureStore.deleteItemAsync(credential);
  if (!/^[!-~]{1,1536}$/.test(value))
    throw new Error("请直接填写密钥，不要包含空格或 Bearer 前缀。");
  await SecureStore.setItemAsync(credential, value, {
    keychainAccessible: SecureStore.WHEN_UNLOCKED_THIS_DEVICE_ONLY,
  });
}
const BUSY_MESSAGE = "服务繁忙，请稍后再试";
class ServiceError extends Error {}
export class FinishedJobError extends ServiceError {}
function checkStatus(status: number) {
  if (status === 404 || status === 410)
    throw new FinishedJobError("分析任务已失效，可以重新提交。");
  if (status === 401) throw new ServiceError("密钥无效，请在设置中重新填写。");
  if (status === 403) throw new ServiceError("请检查 Finnox 账户权限或余额。");
  if (status === 413 || status === 415)
    throw new ServiceError("附件大小或格式不受支持。");
  if (status < 200 || status >= 300)
    throw new ServiceError(BUSY_MESSAGE);
}
type Job = {
  file: File;
  type: MediaType;
  mimeType: string;
  parameters?: Record<string, string>;
  idempotencyKey: string;
  requestId?: string;
  signal: AbortSignal;
  onAccepted: (id: string) => Promise<void>;
};

// Only a user-initiated save or manual action may start an upload.
export async function analyzeMedia(job: Job): Promise<Analysis> {
  const token = await SecureStore.getItemAsync(credential);
  if (!token) throw new ServiceError("请先在设置中填写 Finnox 密钥。");
  const headers = { Authorization: "Bearer " + token };
  let id = job.requestId;
  if (!id && !job.parameters)
    throw new ServiceError("旧分析缺少请求参数，请重新发起分析。");
  // Accepted jobs only need a query; validate the file again before every upload.
  const uploadMime = !id
    ? (await validateMediaFile(job.file, job.type, job.mimeType)).mimeType
    : job.mimeType;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 180000);
  const cancel = () => controller.abort();
  job.signal.addEventListener("abort", cancel);
  try {
    if (job.signal.aborted) throw new ServiceError("分析已取消。");
    if (!id) {
      const response = await job.file.upload(endpoint, {
        uploadType: UploadType.MULTIPART,
        fieldName: "file",
        mimeType: uploadMime,
        parameters: job.parameters,
        headers: { ...headers, "Idempotency-Key": job.idempotencyKey },
        signal: controller.signal,
      });
      checkStatus(response.status);
      const data = JSON.parse(response.body);
      if (
        response.status !== 202 ||
        typeof data.request_id !== "string" ||
        !data.request_id
      )
        throw new ServiceError(BUSY_MESSAGE);
      id = String(data.request_id);
      await job.onAccepted(id);
    }
    while (!controller.signal.aborted) {
      const response = await fetch(endpoint + "/" + encodeURIComponent(id), {
        credentials: "omit",
        headers,
        signal: controller.signal,
      });
      checkStatus(response.status);
      const task = readTask(await response.json());
      if (task.status === "completed") return task.result;
      if (task.status === "failed")
        throw new FinishedJobError(BUSY_MESSAGE);
      await new Promise((resolve) => setTimeout(resolve, 5200));
    }
    throw new ServiceError(BUSY_MESSAGE);
  } catch (error) {
    if (job.signal.aborted) throw new ServiceError("分析已取消。");
    if (error instanceof ServiceError) throw error;
    throw new ServiceError(BUSY_MESSAGE);
  } finally {
    clearTimeout(timeout);
    job.signal.removeEventListener("abort", cancel);
  }
}
