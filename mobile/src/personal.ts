import { randomUUID } from "expo-crypto";
import { analysisParams } from "../../shared/finnox.mjs";
import { File } from "expo-file-system";
import { refreshDerivedEmotion } from "../../shared/domain.mjs";
import { sharedStatuses } from "../../shared/status.mjs";
import { dayKey, MOODS } from "./types";
import type {
  Attachment,
  Mood,
  Note,
  State,
  User,
} from "./types";
import {
  analyzeMedia,
  hasKey,
  setKey,
  FinishedJobError,
} from "./personalFinnox";
import {
  attachmentFile,
  openVault,
  persist,
  removeOrphans,
} from "./personalVault";

type LocalNote = Note & {
  updateStatus: boolean;
  mimeType?: string;
  job?: { key: string; requestId?: string; params?: Record<string, string> };
};
type Diary = {
  user: User & {
    manualStatus?: {
      mood: Mood;
      message: string;
      updatedAt: string;
      source: "self";
    };
  };
  notes: LocalNote[];
};
let diary: Diary;
let ready = false;
let queue = Promise.resolve();
const active = new Map<string, AbortController>();
const analysisErrors = new Map<string, string>();

// Keep slow network requests outside the serialized local transactions.
function serial<T>(run: () => Promise<T>): Promise<T> {
  const result = queue.then(run);
  queue = result.then(
    () => undefined,
    () => undefined,
  );
  return result;
}
function snapshot(): State {
  const { user, notes } = diary;
  return {
    user,
    notes: notes.map((n) => ({
      ...n,
      authorName: user.name,
      analysisError: analysisErrors.get(n.id),
      analysis: active.has(n.id)
        ? { source: "finnox", status: "processing" }
        : n.analysis,
    })),
    statuses: sharedStatuses({ users: [user], notes, spaces: [] }, user.id),
    spaces: [],
    notifications: [],
    config: { finnoxReady: ready, shareOrigin: "" },
  };
}
export function initialize(): Promise<State> {
  return serial(async () => {
    if (diary) return snapshot();
    try {
      const saved = await openVault<Diary>();
      ready = await hasKey();
      const value: Diary = saved ?? {
        user: {
          id: "me",
          name: "小满",
          avatar: "purple",
          analysisEnabled: false,
          statusSharingEnabled: false,
          statusSpaceIds: [],
        },
        notes: [],
      };
      if (!Array.isArray(value.notes) || value.user?.id !== "me")
        throw new Error();
      if (saved) removeOrphans(new Set(value.notes.map((n) => n.mediaUrl)));
      let changed = false;
      for (const note of value.notes) {
        if (refreshDerivedEmotion(note)) changed = true;
      }
      if (changed) await persist(value);
      diary = value;
      return snapshot();
    } catch {
      throw new Error("暂时无法打开本机日记，请解锁设备后重试。");
    }
  });
}
async function commit(next: Diary) {
  try {
    await persist(next);
  } catch {
    throw new Error("未能保存到本机，请检查剩余存储空间。");
  }
  diary = next;
}
function allowedMood(value: unknown): value is Mood {
  return (
    typeof value === "string" &&
    Object.prototype.hasOwnProperty.call(MOODS, value)
  );
}
export function mediaSource(name: string) {
  return { uri: attachmentFile(name).uri };
}
export function saveNote(
  fields: Record<string, string>,
  asset: Attachment | null,
) {
  return serial(async () => {
    const id = randomUUID();
    const body = fields.body.trim();
    const mood = allowedMood(fields.mood) ? fields.mood : null;
    if ((!body && !asset) || body.length > 10000 || fields.title.length > 80)
      throw new Error("请检查日记内容和长度。");
    const note: LocalNote = {
      id,
      authorId: "me",
      authorName: diary.user.name,
      authorAvatar: diary.user.avatar,
      type: asset?.type ?? "text",
      title: fields.title.trim() || body.slice(0, 24) || "记录一个小瞬间",
      body,
      mood,
      manualMood: !!mood,
      own: true,
      date: dayKey(),
      createdAt: new Date().toISOString(),
      updateStatus: fields.updateStatus !== "false",
      draft: fields.draft === "true",
      visibility: "private",
      spaceId: "",
      reactions: [],
      bookmarked: false,
    };
    let dest: File | undefined;
    if (asset) {
      const suffix =
        /\.([a-zA-Z0-9]{1,8})$/.exec(asset.name)?.[1].toLowerCase() || "bin";
      note.mediaUrl = id + "." + suffix;
      note.mimeType = asset.mimeType;
      dest = attachmentFile(note.mediaUrl);
    }
    try {
      if (asset && dest) await new File(asset.uri).copy(dest);
      await commit({ ...diary, notes: [note, ...diary.notes] });
    } catch {
      if (dest?.exists) dest.delete();
      throw new Error("未能保存日记，请检查附件和可用空间。");
    }
    analyzeAfterSave(note, fields.analyzeOnSave === "true");
  });
}
function find(id: string) {
  const note = diary.notes.find((n) => n.id === id);
  if (!note) throw new Error("找不到这篇日记。");
  return note;
}
async function replace(note: LocalNote) {
  const notes = diary.notes.map((n) => (n.id === note.id ? note : n));
  if (note.createdAt !== find(note.id).createdAt)
    notes.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  await commit({ ...diary, notes });
}

// Queue only after the diary write succeeds. Uploads must not block local saves.
function analyzeAfterSave(note: LocalNote, requested: boolean) {
  if (
    note.draft || !note.mediaUrl || !ready || active.has(note.id) ||
    (!requested && !diary.user.analysisEnabled)
  ) return;
  void submit(note.id).catch((error) => {
    if (ready && diary.notes.some((n) => n.id === note.id))
      analysisErrors.set(note.id, error.message || "服务繁忙，请稍后再试");
  });
}

// Interrupted tasks retain their key and request ID for the next explicit action.
async function submit(id: string) {
  const controller = new AbortController();
  const job = await serial(async () => {
    const n = find(id);
    if (active.has(id) || n.draft || !ready || !n.mediaUrl)
      throw new Error("请确认已保存附件并配置 Finnox 密钥。");
    if (
      n.job && !n.job.requestId &&
      (!n.job.params || Object.hasOwn(n.job.params, "prompt"))
    ) {
      // Changing saved parameters requires a new key and fresh consent.
      await replace({ ...n, job: undefined });
      throw new Error("旧分析参数已失效，请再次点击发起分析。");
    }
    const job = n.job ?? { key: randomUUID(), params: analysisParams() };
    await replace({ ...n, job });
    analysisErrors.delete(id);
    active.set(id, controller);
    return {
      file: attachmentFile(n.mediaUrl),
      type: n.type,
      mimeType: n.mimeType || "",
      parameters: job.params,
      signal: controller.signal,
      idempotencyKey: job.key,
      requestId: job.requestId,
      onAccepted: (requestId: string) =>
        serial(async () => {
          const current = find(id);
          if (current.job?.key !== job.key || controller.signal.aborted)
            throw new Error();
          await replace({ ...current, job: { ...job, requestId } });
        }),
    };
  });
  try {
    const result = await analyzeMedia(job);
    await serial(async () => {
      const n = find(id);
      if (controller.signal.aborted || n.job?.key !== job.idempotencyKey)
        return;
      await replace({ ...n, analysis: result, job: undefined });
    });
  } catch (error) {
    if (error instanceof FinishedJobError) {
      await serial(async () => {
        const n = diary.notes.find((item) => item.id === id);
        if (n?.job?.key === job.idempotencyKey)
          await replace({ ...n, job: undefined });
      });
    }
    throw error;
  } finally {
    active.delete(id);
  }
}

type Changes = Partial<Note> & {
  publish?: boolean;
  analyzeOnSave?: boolean;
  kind?: string;
  name?: string;
  analysisEnabled?: boolean;
  message?: string;
  key?: string;
};
const unsupported = () => new Error("个人版不支持这项操作。");
async function change(path: string, method: string, values: Changes) {
  const user = { ...diary.user };
  if (path === "/profile" && method === "PATCH") {
    if (typeof values.name === "string" && values.name.trim())
      user.name = values.name.trim().slice(0, 20);
    else if (typeof values.analysisEnabled === "boolean")
      user.analysisEnabled = values.analysisEnabled;
    else throw unsupported();
    return commit({ ...diary, user });
  }
  if (path === "/status" && method === "PATCH" && allowedMood(values.mood)) {
    user.manualStatus = {
      mood: values.mood,
      message: values.message?.trim() || MOODS[values.mood].message,
      source: "self",
      updatedAt: new Date().toISOString(),
    };
    return commit({ ...diary, user });
  }
  if (
    path === "/finnox-key" &&
    method === "PATCH" &&
    typeof values.key === "string"
  ) {
    await setKey(values.key);
    ready = !!values.key;
    active.forEach((job) => job.abort());
    analysisErrors.clear();
    await commit({
      ...diary,
      notes: diary.notes.map((n) => ({ ...n, job: undefined })),
    });
    return;
  }
  const match = /^\/notes\/([0-9a-f-]{36})(\/react|\/analyze)?$/.exec(path);
  if (!match) throw unsupported();
  const n = { ...find(match[1]) };
  if (method === "DELETE" && !match[2]) {
    active.get(n.id)?.abort();
    analysisErrors.delete(n.id);
    await commit({
      ...diary,
      notes: diary.notes.filter((item) => item.id !== n.id),
    });
    if (n.mediaUrl) {
      const file = attachmentFile(n.mediaUrl);
      if (file.exists) file.delete();
    }
    return;
  }
  let savedEntry = false;
  if (method === "POST" && match[2] === "/react" && values.kind === "bookmark")
    n.bookmarked = !n.bookmarked;
  else if (
    method === "POST" &&
    match[2] === "/analyze" &&
    n.type === "text" &&
    !n.draft
  )
    throw new Error("文字日记请手动记录心情。");
  else if (method === "PATCH" && !match[2]) {
    if (values.visibility !== undefined || values.spaceId !== undefined)
      throw unsupported();
    if (values.title !== undefined) {
      if (!values.title.trim() || values.title.length > 80)
        throw new Error("标题需要 1–80 个字。");
      n.title = values.title.trim();
    }
    if (values.body !== undefined) {
      if (
        (!values.body.trim() && n.type === "text") ||
        values.body.length > 10000
      )
        throw new Error("文字笔记需要正文，最多 10000 字。");
      n.body = values.body.trim();
    }
    if (allowedMood(values.mood)) {
      n.mood = values.mood;
      n.manualMood = true;
    }
    if (values.selfReport)
      n.selfReport = {
        ...values.selfReport,
        updatedAt: new Date().toISOString(),
      };
    const publishing = n.draft && values.publish === true;
    savedEntry = publishing || values.title !== undefined || values.body !== undefined;
    if (publishing) {
      n.draft = false;
      n.date = dayKey();
      n.createdAt = new Date().toISOString();
    }
    if (
      n.type === "text" &&
      !n.draft &&
      (values.publish || values.body !== undefined)
    )
      n.analysis = null;
  } else throw unsupported();
  await replace(n);
  if (savedEntry) analyzeAfterSave(n, values.analyzeOnSave === true);
}
export async function api<T = unknown>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = options.method ?? "GET";
  if (path === "/state" && method === "GET")
    return serial(async () => snapshot() as T);
  const values: Changes = options.body ? JSON.parse(String(options.body)) : {};
  const media = /^\/notes\/([0-9a-f-]{36})\/submit-media$/.exec(path);
  if (media && method === "POST") await submit(media[1]);
  else await serial(() => change(path, method, values));
  return { ok: true } as T;
}
export const patch = (path: string, body: unknown) =>
  api(path, { method: "PATCH", body: JSON.stringify(body) });
export const post = (path: string, body: unknown = {}) =>
  api(path, { method: "POST", body: JSON.stringify(body) });
