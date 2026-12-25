import "dotenv/config";
import express from "express";
import multer from "multer";
import fs from "node:fs";
import path from "node:path";
import { randomBytes, randomUUID, createHash } from "node:crypto";
import { fileURLToPath, pathToFileURL } from "node:url";
import { openStore, seedUser } from "./store.mjs";
import { validateMediaFile } from "./media.mjs";
import { isSupportedMime } from "../shared/media.mjs";
import { analysisParams } from "../shared/finnox.mjs";
import { Finnox } from "./finnox.mjs";
import { sharedStatuses, STATUS_MESSAGES } from "../shared/status.mjs";
import {
  MOODS,
  dateKey,
  visibleNote,
} from "../shared/domain.mjs";

const validMood = (value) =>
  typeof value === "string" && Object.hasOwn(MOODS, value);
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
export async function startServer(options = {}) {
  const dataDir = path.resolve(
    options.dataDir || process.env.DATA_DIR || path.join(root, "data"),
  );
  const uploadDir = path.join(dataDir, "media");
  fs.mkdirSync(uploadDir, { recursive: true, mode: 0o700 });
  const { db, save } = openStore(dataDir);
  const app = express();
  app.enable("case sensitive routing");
  const finnox = new Finnox(options.finnox);
  const port = options.port ?? Number(process.env.PORT || 5173);
  const shareOrigin = options.shareOrigin || process.env.APP_ORIGIN || "";
  const sha = (token) => createHash("sha256").update(token).digest("hex");
  const fail = (code, message) =>
    Object.assign(new Error(message), { status: code });
  const ownNote = (req) => {
    const n = db.notes.find(
      (n) => n.id === req.params.id && n.authorId === req.user.id,
    );
    if (!n) throw fail(404, "没有找到这篇笔记。");
    return n;
  };
  const mimeLimits = {
    photo: 10_000_000,
    audio: 25_000_000,
    video: 100_000_000,
  };
  const upload = multer({
    dest: uploadDir,
    limits: { fileSize: 100_000_000, files: 1, fields: 12, fieldSize: 30000 },
    fileFilter(req, file, cb) {
      cb(
        isSupportedMime(file.mimetype)
          ? null
          : fail(415, "请选择支持的 JPG、PNG、WebP 照片或常见音视频文件。"),
        true,
      );
    },
  });
  app.disable("x-powered-by");
  // Single-process safeguards for private deployments. Use an authenticated
  // gateway and durable quotas before allowing untrusted clients.
  let resetAt = 0;
  const writes = new Map();
  app.use("/api", (req, res, next) => {
    if (["GET", "HEAD", "OPTIONS"].includes(req.method)) return next();
    if (Date.now() >= resetAt) {
      writes.clear();
      resetAt = Date.now() + 60000;
    }
    const session = req.path.toLowerCase().replace(/\/+$/, "") === "/session";
    const id = (session ? "signup:" : "write:") + req.ip;
    const count = writes.get(id) || 0;
    if ((!count && writes.size >= 4096) || count >= (session ? 12 : 80))
      return res.status(429).json({ error: "请求过于频繁，请稍后再试。" });
    writes.set(id, count + 1);
    next();
  });
  app.use(express.json({ limit: "100kb" }));
  app.use("/api", (req, res, next) => {
    res.set("Cache-Control", "no-store");
    res.set("X-Content-Type-Options", "nosniff");
    if (["POST", "PATCH", "DELETE"].includes(req.method)) {
      const origin = req.get("origin");
      if (
        origin &&
        origin !== `${req.protocol}://${req.get("host")}` &&
        origin !== shareOrigin
      )
        return res.status(403).json({ error: "请求来源不受支持。" });
      if (req.get("sec-fetch-site") === "cross-site")
        return res.status(403).json({ error: "请从应用内执行此操作。" });
    }
    const cookie =
      /^Bearer ([a-f0-9]{64})$/.exec(req.get("authorization") || "")?.[1] ||
      (req.get("x-xinqing-client") === "mobile"
        ? undefined
        : /(?:^|;\s*)xinqing_session=([^;]+)/.exec(
            req.headers.cookie || "",
          )?.[1]);
    const session =
      cookie &&
      db.sessions.find((s) => s.hash === sha(cookie) && s.expires > Date.now());
    req.user = session ? db.users.find((u) => u.id === session.userId) : null;
    next();
  });
  app.post("/api/session", (req, res) => {
    let accessToken;
    if (!req.user) {
      const user = seedUser(db);
      const token = randomBytes(32).toString("hex");
      accessToken = token;
      db.sessions = db.sessions.filter((s) => s.expires > Date.now());
      db.sessions.push({
        hash: sha(token),
        userId: user.id,
        expires: Date.now() + 365 * 86400000,
      });
      save();
      if (req.get("x-xinqing-client") !== "mobile")
        res.cookie("xinqing_session", token, {
          httpOnly: true,
          sameSite: "lax",
          secure: req.secure || process.env.NODE_ENV === "production",
          maxAge: 365 * 86400000,
        });
      req.user = user;
    }
    res.json({
      user: req.user,
      ...(req.get("x-xinqing-client") === "mobile" && accessToken
        ? { token: accessToken }
        : {}),
    });
  });
  app.get("/api/health", (req, res) => res.json({ ok: true }));
  app.use("/api", (req, res, next) =>
    req.user
      ? next()
      : res.status(401).json({ error: "账户连接已失效，请重新连接。" }),
  );
  app.get("/api/state", (req, res) => {
    const spaces = db.spaces.filter((s) => s.members.includes(req.user.id));
    const ids = new Set(spaces.flatMap((s) => s.members));
    res.json({
      user: req.user,
      spaces,
      members: db.users
        .filter((u) => ids.has(u.id))
        .map(({ id, name, avatar }) => ({ id, name, avatar })),
      statuses: sharedStatuses(db, req.user.id),
      notifications: db.statusHugs
        .filter((h) => h.receiverId === req.user.id)
        .slice(-30)
        .reverse()
        .map((h) => ({
          id: h.id,
          name: db.users.find((u) => u.id === h.senderId)?.name || "好友",
          createdAt: h.createdAt,
        })),
      notes: db.notes
        .map((n) => visibleNote(n, req.user.id, db.spaces, db.users))
        .filter(Boolean)
        .sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)),
      config: {
        finnoxReady: !!finnox.token,
        shareOrigin,
      },
    });
  });
  app.patch("/api/profile", (req, res) => {
    const profile = { ...req.user };
    if (req.body.statusSharingEnabled !== undefined) {
      if (typeof req.body.statusSharingEnabled !== "boolean")
        throw fail(400, "请选择是否共享心情。");
      profile.statusSharingEnabled = req.body.statusSharingEnabled;
    }
    if (req.body.statusSpaceIds !== undefined) {
      if (
        !Array.isArray(req.body.statusSpaceIds) ||
        req.body.statusSpaceIds.some(
          (id) =>
            !db.spaces.some(
              (s) => s.id === id && s.members.includes(req.user.id),
            ),
        )
      )
        throw fail(400, "请选择已加入的好友分组。");
      profile.statusSpaceIds = [...new Set(req.body.statusSpaceIds)];
    }
    if (req.body.name !== undefined) {
      const name = String(req.body.name).trim();
      if (!name || name.length > 20) throw fail(400, "昵称需要 1–20 个字。");
      profile.name = name;
    }
    if (req.body.analysisEnabled !== undefined) {
      if (typeof req.body.analysisEnabled !== "boolean")
        throw fail(400, "设置值不正确。");
      profile.analysisEnabled = req.body.analysisEnabled;
      if (!profile.analysisEnabled)
        for (const note of db.notes.filter(
          (n) =>
            n.authorId === req.user.id &&
            n.analysis?.source === "finnox" &&
            !n.analysis.requested &&
            ["queued", "processing"].includes(n.analysis.status),
        ))
          note.analysis.status = "paused";
    }
    Object.assign(req.user, profile);
    save();
    res.json({ user: req.user });
  });
  function beginAnalysis(note, user, requested = false) {
    if (note.draft) return;
    if (note.type === "text") {
      note.analysis = null;
      return;
    }
    if (!user.analysisEnabled && !requested) {
      note.analysis ??= null;
      return;
    }
    const current = note.analysis;
    if (["queued", "processing"].includes(current?.status)) return;
    // A retry must reuse the original parameters and idempotency key.
    if (
      current?.source === "finnox" &&
      !current.terminal &&
      ["error", "paused", "needs_setup"].includes(current.status)
    ) {
      current.requested = requested;
      current.status = finnox.token ? "queued" : "needs_setup";
      current.error = null;
      current.retryAt = 0;
      return;
    }
    if (!note.manualMood) note.mood = null;
    note.analysis = {
      source: "finnox",
      requested,
      status: finnox.token ? "queued" : "needs_setup",
      key: randomUUID(),
      params: {
        ...analysisParams(),
        ...(process.env.FINNOX_MODEL
          ? { model: process.env.FINNOX_MODEL }
          : {}),
      },
    };
  }
  app.post("/api/notes", upload.single("file"), (req, res, next) => {
    try {
      const {
        title = "",
        body = "",
        type = "text",
        visibility = "private",
        spaceId,
        mood = "",
        draft = "false",
        updateStatus = "true",
      } = req.body;
      if (
        !["text", "photo", "audio", "video"].includes(type) ||
        !["private", "mood", "full"].includes(visibility)
      )
        throw fail(400, "笔记类型或可见范围不正确。");
      if (
        typeof title !== "string" ||
        typeof body !== "string" ||
        title.length > 80 ||
        body.length > 10000
      )
        throw fail(400, "标题最多 80 字，正文最多 10000 字。");
      if (mood !== "" && !validMood(mood)) throw fail(400, "情绪选项不正确。");
      if (!body.trim() && !req.file)
        throw fail(400, "写下一点内容，或添加一份照片、音频、视频。");
      if (type !== "text" && !req.file) throw fail(400, "请先添加媒体文件。");
      if (type === "text" && req.file)
        throw fail(400, "请为媒体选择正确的笔记类型。");
      if (
        req.file &&
        (!req.file.mimetype.startsWith(
          { photo: "image/", audio: "audio/", video: "video/" }[type],
        ) ||
          req.file.size > mimeLimits[type])
      )
        throw fail(400, "文件类型不匹配或超过该类型的大小限制。");
      if (
        visibility !== "private" &&
        !db.spaces.some(
          (s) => s.id === spaceId && s.members.includes(req.user.id),
        )
      )
        throw fail(403, "请先选择你已加入的共享空间。");
      if (req.file)
        req.file.mimetype = validateMediaFile({ ...req.file, type }).mimeType;
      const note = {
        id: randomUUID(),
        authorId: req.user.id,
        title: title.trim() || body.trim().slice(0, 24) || "记录一个小瞬间",
        body: body.trim(),
        type,
        visibility,
        spaceId: spaceId || null,
        mood: mood || null,
        manualMood: !!mood,
        draft: draft === "true",
        updateStatus: updateStatus !== "false",
        date: dateKey(),
        createdAt: new Date().toISOString(),
        reactions: [],
        bookmarks: [],
      };
      if (req.file)
        Object.assign(note, {
          mediaPath: path.resolve(req.file.path),
          mediaMime: req.file.mimetype,
          mediaName: `diary.${
            path
              .extname(req.file.originalname)
              .slice(1)
              .replace(/[^a-z0-9]/gi, "")
              .slice(0, 8) || "bin"
          }`,
        });
      beginAnalysis(note, req.user, req.body.analyzeOnSave === "true");
      db.notes.push(note);
      save();
      res
        .status(201)
        .json({ note: visibleNote(note, req.user.id, db.spaces, db.users) });
    } catch (error) {
      if (req.file) fs.rmSync(req.file.path, { force: true });
      next(error);
    }
  });
  app.patch("/api/notes/:id", (req, res) => {
    const original = ownNote(req);
    const note = { ...original };
    if (req.body.title !== undefined) {
      if (
        typeof req.body.title !== "string" ||
        !req.body.title.trim() ||
        req.body.title.length > 80
      )
        throw fail(400, "标题需要 1–80 个字。");
      note.title = req.body.title.trim();
    }
    if (req.body.body !== undefined) {
      if (
        typeof req.body.body !== "string" ||
        req.body.body.length > 10000 ||
        (note.type === "text" && !req.body.body.trim())
      )
        throw fail(400, "文字笔记需要正文，最多 10000 字。");
      note.body = req.body.body.trim();
    }
    if (req.body.mood !== undefined) {
      if (!validMood(req.body.mood)) throw fail(400, "请选择一种情绪。");
      note.mood = req.body.mood;
      note.manualMood = true;
    }
    if (req.body.selfReport !== undefined) {
      const report = req.body.selfReport;
      if (
        !report ||
        !Array.isArray(report.tags) ||
        report.tags.length > 5 ||
        report.tags.some(
          (tag) =>
            typeof tag !== "string" || !tag.trim() || tag.trim().length > 20,
        ) ||
        typeof report.reflection !== "string" ||
        report.reflection.length > 1000 ||
        !["", "listen", "company", "space", "advice"].includes(
          report.supportPreference,
        )
      )
        throw fail(
          400,
          "请填写最多 5 个感受标签（各 20 字）、1000 字以内的补充和有效的陪伴偏好。",
        );
      note.selfReport = {
        tags: [...new Set(report.tags.map((tag) => tag.trim()))],
        reflection: report.reflection.trim(),
        supportPreference: report.supportPreference,
        updatedAt: new Date().toISOString(),
      };
    }
    if (req.body.visibility !== undefined) {
      if (!["private", "mood", "full"].includes(req.body.visibility))
        throw fail(400, "请选择有效的可见范围。");
      const spaceId = req.body.spaceId || note.spaceId;
      if (
        req.body.visibility !== "private" &&
        !db.spaces.some(
          (s) => s.id === spaceId && s.members.includes(req.user.id),
        )
      )
        throw fail(403, "你尚未加入这个空间。");
      note.visibility = req.body.visibility;
      note.spaceId = spaceId;
    }
    const publishing = req.body.publish === true && note.draft;
    if (publishing) {
      note.draft = false;
      note.createdAt = new Date().toISOString();
      note.date = dateKey();
    }
    if (publishing || req.body.title !== undefined || req.body.body !== undefined)
      beginAnalysis(note, req.user, req.body.analyzeOnSave === true);
    Object.assign(original, note);
    save();
    res.json({ ok: true });
  });
  app.delete("/api/notes/:id", (req, res) => {
    const note = ownNote(req);
    db.notes = db.notes.filter((n) => n.id !== note.id);
    save();
    if (note.mediaPath) fs.rmSync(note.mediaPath, { force: true });
    res.json({ ok: true });
  });
  app.post("/api/notes/:id/analyze", (req, res) => {
    const note = ownNote(req);
    if (note.type === "text") throw fail(400, "文字日记请手动记录心情。");
    if (note.draft) throw fail(400, "发布笔记后再分析。");
    if (note.type !== "text" && !note.mediaPath)
      throw fail(400, "找不到原始附件。");
    beginAnalysis(note, req.user, true);
    nextSubmission = 0;
    save();
    res.json({ ok: true });
  });
  app.post("/api/notes/:id/react", (req, res) => {
    const note = db.notes.find((n) => n.id === req.params.id);
    if (!note || !visibleNote(note, req.user.id, db.spaces, db.users))
      throw fail(404, "笔记不可见。");
    const kind = req.body.kind === "bookmark" ? "bookmarks" : "reactions";
    note[kind] ||= [];
    note[kind] = note[kind].includes(req.user.id)
      ? note[kind].filter((x) => x !== req.user.id)
      : [...note[kind], req.user.id];
    save();
    res.json({ ok: true });
  });
  app.get("/api/media/:id", (req, res) => {
    const note = db.notes.find((n) => n.id === req.params.id);
    const view = note && visibleNote(note, req.user.id, db.spaces, db.users);
    if (!view || view.moodOnly || !note.mediaPath)
      throw fail(404, "文件不可见。");
    res.type(note.mediaMime).sendFile(note.mediaPath);
  });
  app.post("/api/spaces/:id/invite", (req, res) => {
    const space = db.spaces.find(
      (s) => s.id === req.params.id && s.ownerId === req.user.id,
    );
    if (!space) throw fail(403, "只有空间创建者可以邀请新成员。");
    db.invites = db.invites.filter(
      (i) => i.spaceId !== space.id && i.expires > Date.now(),
    );
    const token = randomBytes(24).toString("hex");
    db.invites.push({
      hash: sha(token),
      spaceId: space.id,
      expires: Date.now() + 7 * 86400000,
    });
    save();
    res.json({ path: `/?invite=${token}`, expires: Date.now() + 7 * 86400000 });
  });
  app.get("/api/invites/:token", (req, res) => {
    const invite = db.invites.find(
      (i) => i.hash === sha(req.params.token) && i.expires > Date.now(),
    );
    const space = invite && db.spaces.find((s) => s.id === invite.spaceId);
    if (!space) throw fail(404, "邀请已过期或已被使用，请对方重新生成。");
    res.json({
      name: space.name,
      kind: space.kind,
      owner: db.users.find((u) => u.id === space.ownerId)?.name,
    });
  });
  app.post("/api/invites/:token/join", (req, res) => {
    const invite = db.invites.find(
      (i) => i.hash === sha(req.params.token) && i.expires > Date.now(),
    );
    const space = invite && db.spaces.find((s) => s.id === invite.spaceId);
    if (!space) throw fail(404, "邀请已过期或已被使用。");
    if (req.body.name)
      req.user.name =
        String(req.body.name).trim().slice(0, 20) || req.user.name;
    if (!space.members.includes(req.user.id)) space.members.push(req.user.id);
    db.invites = db.invites.filter((i) => i !== invite);
    save();
    res.json({ spaceId: space.id });
  });
  app.get("/api/export", (req, res) => {
    res.attachment("xinqing-diary.json").json({
      exportedAt: new Date().toISOString(),
      profile: { name: req.user.name },
      notes: db.notes
        .filter((n) => n.authorId === req.user.id)
        .map((n) => visibleNote(n, req.user.id, db.spaces, db.users)),
    });
  });
  app.patch("/api/status", (req, res) => {
    const { mood, message } = req.body;
    if (!validMood(mood)) throw fail(400, "请选择你的心情。");
    if (
      message !== undefined &&
      (typeof message !== "string" || message.length > 60)
    )
      throw fail(400, "心情短句最多 60 字。");
    req.user.manualStatus = {
      mood,
      message: message?.trim() || STATUS_MESSAGES[mood],
      source: "self",
      updatedAt: new Date().toISOString(),
    };
    save();
    res.json({ ok: true });
  });
  app.post("/api/status/:userId/hug", (req, res) => {
    const view = sharedStatuses(db, req.user.id).find(
      (s) => s.userId === req.params.userId,
    );
    if (!view?.status || view.own) throw fail(404, "这份心情暂未共享。");
    const exists = db.statusHugs.find(
      (h) =>
        h.senderId === req.user.id &&
        h.receiverId === view.userId &&
        h.statusAt === view.status.updatedAt,
    );
    if (exists) db.statusHugs = db.statusHugs.filter((h) => h !== exists);
    else
      db.statusHugs.push({
        id: randomUUID(),
        senderId: req.user.id,
        receiverId: view.userId,
        statusAt: view.status.updatedAt,
        createdAt: new Date().toISOString(),
      });
    save();
    res.json({ ok: true });
  });
  app.use("/api", (req, res) =>
    res.status(404).json({ error: "接口不存在。" }),
  );
  app.use((error, req, res, next) => {
    if (
      req.file?.path &&
      !db.notes.some((n) => n.mediaPath === path.resolve(req.file.path))
    )
      fs.rmSync(req.file.path, { force: true });
    if (error.type === "entity.parse.failed")
      return res.status(400).json({ error: "无法解析请求内容。" });
    res
      .status(error.code === "LIMIT_FILE_SIZE" ? 413 : error.status || 500)
      .json({
        error:
          error.code === "LIMIT_FILE_SIZE"
            ? "文件过大，视频上限为 100 MB。"
            : error.status && !error.type && error.status < 500
              ? error.message
              : "操作没有完成，请稍后重试。",
      });
  });

  let running = false,
    nextSubmission = 0;
  async function tick() {
    if (running || !finnox.token) return;
    const note = db.notes.find(
      (n) =>
        n.analysis?.source === "finnox" &&
        ["queued", "processing"].includes(n.analysis.status) &&
        (n.analysis.retryAt || 0) <= Date.now() &&
        (n.analysis.requestId || nextSubmission <= Date.now()),
    );
    if (!note) return;
    running = true;
    const a = note.analysis;
    try {
      if (!a.requestId) {
        const user = db.users.find((u) => u.id === note.authorId);
        if (!user || (!user.analysisEnabled && !a.requested)) {
          a.status = "paused";
          save();
          return;
        }
        // Never replay a retired prompt or change the body under an existing key.
        if (!a.params || Object.hasOwn(a.params, "prompt")) {
          a.terminal = true;
          throw new Error("旧分析参数已失效，请重新发起分析。");
        }
        nextSubmission = Date.now() + 11000;
        const requestId = await finnox.submit(note);
        if (
          note.analysis !== a ||
          !db.notes.includes(note) ||
          a.status === "paused"
        )
          return;
        a.requestId = requestId;
        a.status = "processing";
        save();
      } else {
        const task = await finnox.query(a.requestId);
        if (
          note.analysis !== a ||
          !db.notes.includes(note) ||
          a.status === "paused"
        )
          return;
        if (task.status === "completed") {
          note.analysis = { ...task.result, requestId: a.requestId };
        } else Object.assign(a, task);
        note.analysis.retryAt = Date.now() + 5000;
        save();
      }
    } catch (error) {
      if (
        note.analysis !== a ||
        !db.notes.includes(note) ||
        a.status === "paused"
      )
        return;
      note.analysis.error = error.message;
      // An expired accepted task needs a new submission after the user retries.
      if ((a.requestId && [404, 410].includes(error.status)) ||
          (!a.requestId && error.status === 422))
        note.analysis.terminal = true;
      // A failed request stops here. Only an explicit retry resumes the saved job.
      note.analysis.status = "error";
      note.analysis.retryAt = 0;
      save();
    } finally {
      running = false;
    }
  }
  const ticker = setInterval(tick, 5000);
  ticker.unref();
  app.use((req, res) => res.status(404).json({ error: "没有找到此接口。" }));
  const server = await new Promise((resolve, reject) => {
    const listener = app.listen(
      port,
      options.host || process.env.HOST || "127.0.0.1",
      () => resolve(listener),
    );
    listener.once("error", reject);
  });
  const origin = `http://127.0.0.1:${server.address().port}`;
  return {
    app,
    server,
    origin,
    dataDir,
    processAnalysis: tick,
    async close() {
      clearInterval(ticker);
      server.closeAllConnections();
      await new Promise((resolve) => server.close(resolve));
    },
  };
}
if (
  process.argv[1] &&
  fs.existsSync(process.argv[1]) &&
  import.meta.url === pathToFileURL(fs.realpathSync(process.argv[1])).href
) {
  const service = await startServer();
  console.log(`\n  心晴 API · ${service.origin}\n`);
  for (const signal of ["SIGINT", "SIGTERM"])
    process.on(signal, async () => {
      await service.close();
      process.exit(0);
    });
}
