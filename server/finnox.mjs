import fs from "node:fs";
import { validateMediaFile } from "./media.mjs";
import { readTask } from "../shared/finnox.mjs";

const BUSY_MESSAGE = "服务繁忙，请稍后再试";
async function responseBody(response) {
  try {
    const body = await response.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) throw new Error();
    return body;
  } catch {
    throw new Error(BUSY_MESSAGE);
  }
}

export class Finnox {
  constructor({
    token = process.env.FINNOX_API_TOKEN,
    base = process.env.FINNOX_API_BASE || "https://api-t.emoraos.com:4443",
    fetcher = fetch,
  } = {}) {
    this.token = token;
    const endpoint = new URL(base);
    if (
      endpoint.protocol !== "https:" ||
      endpoint.username ||
      endpoint.password ||
      endpoint.search ||
      endpoint.hash
    )
      throw new Error(
        "FINNOX_API_BASE 必须使用不含凭证和查询参数的 HTTPS 地址。",
      );
    this.base = endpoint.href.replace(/\/$/, "");
    this.fetch = fetcher;
  }
  async request(url, options = {}) {
    let res;
    try {
      res = await this.fetch(url, {
        ...options,
        headers: { ...options.headers, Authorization: `Bearer ${this.token}` },
        signal: AbortSignal.timeout(90000),
        redirect: "error",
      });
    } catch {
      // Never persist the underlying transport error, which may contain request details.
      throw new Error(BUSY_MESSAGE);
    }
    if (!res.ok) {
      const descriptions = {
        401: "Finnox 凭证无效，请检查服务端配置。",
        403: "Finnox 账户权限或余额不足。",
        404: "分析任务不存在。",
        410: "分析结果已过期。",
        413: "文件超出 Finnox 大小限制。",
        415: "媒体格式不受支持或内容与格式不符。",
        409: "幂等提交参数冲突。",
        422: "Finnox 分析参数无效。",
      };
      const error = new Error(
        descriptions[res.status] || BUSY_MESSAGE,
      );
      error.status = res.status;
      throw error;
    }
    return res;
  }
  async submit(note) {
    const media = validateMediaFile({
      path: note.mediaPath, mimetype: note.mediaMime,
      originalname: note.mediaName, type: note.type,
    });
    const form = new FormData();
    form.set(
      "file",
      new Blob([fs.readFileSync(note.mediaPath)], { type: media.mimeType }),
      note.mediaName,
    );
    // Persisted parameters make retries byte-for-byte equivalent at the business level.
    for (const [key, value] of Object.entries(note.analysis.params))
      form.set(key, value);
    const res = await this.request(`${this.base}/v1/analyses`, {
      method: "POST",
      body: form,
      headers: { "Idempotency-Key": note.analysis.key },
    });
    if (res.status !== 202) throw new Error("服务繁忙，请稍后再试");
    const body = await responseBody(res);
    if (typeof body.request_id !== "string" || !body.request_id)
      throw new Error("服务繁忙，请稍后再试");
    return body.request_id;
  }
  async query(id) {
    const res = await this.request(
      `${this.base}/v1/analyses/${encodeURIComponent(id)}`,
    );
    const task = await responseBody(res);
    try {
      return readTask(task);
    } catch {
      throw new Error(BUSY_MESSAGE);
    }
  }
}
