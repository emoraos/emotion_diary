import React, { useRef, useState } from "react";
import * as ExpoLinking from "expo-linking";
import {
  View,
  Text,
  Pressable,
  TextInput,
  type ScrollViewInstance,
  Image,
  Alert,
  StyleSheet,
} from "react-native";
import {
  ShieldCheck,
  Trash2,
  RefreshCw,
  Send,
  Check,
  Pencil,
} from "lucide-react-native";
import {
  Sheet,
  Button,
  Field,
  ToggleRow,
  MoodPicker,
  Face,
  s as u,
} from "./ui";
import { AnalysisOption } from "./AnalysisOption";
import { State, Note, Mood, COLORS as C, MOODS, KINDS, since } from "./types";
import { api, patch, mediaSource } from "./api";
import { AudioPlayer, VideoPlayer, SeekRequest } from "./Media";
import { AnalysisView, EmotionTags, NoteEmotionTags, a } from "./Analysis";
import { Reflection } from "./Reflection";
export function StatusEditor({
  data,
  onClose,
  refresh,
  notify,
}: {
  data: State;
  onClose: () => void;
  refresh: () => Promise<void>;
  notify: (v: string) => void;
}) {
  const own = data.statuses.find((s) => s.own)?.status;
  const [mood, setMood] = useState<Mood | null>(own?.mood || null),
    [message, setMessage] = useState(own?.mood ? own.message : ""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function save() {
    if (!mood) return;
    setBusy(true);
    try {
      await patch("/status", { mood, message });
      await refresh();
      notify("已更新这一刻的心情");
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet
      title="此刻，你感觉怎么样？"
      onClose={onClose}
      footer={
        <View style={{ flex: 1 }}>
          <Button
            title="更新心情状态"
            onPress={() => void save()}
            disabled={!mood}
            loading={busy}
          />
        </View>
      }
    >
      <View style={s.bigFace}>
        {mood ? (
          <Face mood={mood} size={94} />
        ) : (
          <Text style={s.statusMessage}>{own?.label || "选择心情"}</Text>
        )}
      </View>
      <MoodPicker
        value={mood}
        onChange={(m) => {
          setMood(m);
          setMessage(MOODS[m].message);
        }}
      />
      <View style={{ height: 18 }} />
      <Field
        label="心情短句"
        value={message}
        onChange={setMessage}
        placeholder="比如：今天有点累，想安静待一会儿"
        maxLength={60}
      />
      <View style={s.privacy}>
        <ShieldCheck size={20} color={C.primary} />
        <Text style={s.privacyText}>
          {data.user.statusSharingEnabled
            ? "授权好友可见 · 24 小时后过期"
            : "仅自己可见 · 24 小时后过期"}
        </Text>
      </View>
      {error && <Text style={u.error}>{error}</Text>}
    </Sheet>
  );
}
export function SettingsPanel({
  data,
  onClose,
  refresh,
  notify,
}: {
  data: State;
  onClose: () => void;
  refresh: () => Promise<void>;
  notify: (v: string) => void;
}) {
  const [sharingOpen, setSharingOpen] = useState(
    !!data.user.statusSharingEnabled,
  );
  const [name, setName] = useState(data.user.name),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const [secret, setSecret] = useState("");
  const [keyMessage, setKeyMessage] = useState("");
  async function openFinnoxPage(url: string): Promise<void> {
    try {
      await ExpoLinking.openURL(url);
    } catch {
      setError("暂时无法打开网页，请稍后重试。");
    }
  }
  async function changeKey(value: string) {
    setBusy(true);
    setError("");
    try {
      await patch("/finnox-key", { key: value });
      setSecret("");
      await refresh();
      setKeyMessage(value ? "密钥已保存，提交分析时验证。" : "密钥已移除。");
    } catch {
      setError("未能更新密钥。请只填写密钥本身，不带空格或 Bearer 前缀。");
    } finally {
      setBusy(false);
    }
  }
  async function update(value: unknown) {
    setBusy(true);
    setError("");
    try {
      await patch("/profile", value);
      await refresh();
      notify("设置已保存");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title="设置" onClose={onClose}>
      <Text style={u.sectionTitle}>个人资料</Text>
      <Field label="我的昵称" value={name} onChange={setName} maxLength={20} />
      <Button
        title="保存昵称"
        secondary
        disabled={!name.trim() || busy}
        onPress={() => void update({ name })}
      />
      <View style={u.separator} />
      <Text style={u.sectionTitle}>记录与隐私</Text>
      <ToggleRow
        title="自动情绪分析"
        subtitle="每次保存日记时自动将照片、音频或视频发送至 Finnox 分析，可能消耗额度。纯文字和草稿不会发送。"
        value={!!data.user.analysisEnabled}
        onChange={(v) => {
          if (busy) return;
          void update({ analysisEnabled: v });
        }}
      />
      {data.user.analysisEnabled && !data.config.finnoxReady && (
        <Text style={u.hint}>媒体分析暂不可用</Text>
      )}
      <View style={u.separator} />
      {process.env.EXPO_PUBLIC_PERSONAL === "1" && (
        <View style={{ gap: 12 }}>
          <Text style={u.sectionTitle}>Finnox 媒体分析</Text>
          <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>
            {[
              ["Finnox 官网", "https://www.finnox.cn"],
              ["获取密钥", "https://portal-t.emoraos.com:4443"],
              ["API 文档", "https://developers.finnox.cn/docs/api"],
            ].map(([label, url]) => (
              <Pressable
                key={url}
                accessibilityRole="link"
                accessibilityLabel={label}
                onPress={() => void openFinnoxPage(url)}
                style={{ paddingVertical: 8 }}
              >
                <Text style={{ color: C.primary, textDecorationLine: "underline" }}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text style={u.hint}>
            密钥仅保存在本机。情绪云分析只发送所选附件，可能消耗 Finnox 额度。
          </Text>
          <Text style={u.rowTitle}>
            {data.config.finnoxReady ? "密钥已配置" : "尚未配置密钥"}
          </Text>
          <TextInput
            value={secret}
            onChangeText={(v) => {
              setSecret(v);
              setKeyMessage("");
            }}
            style={u.input}
            accessibilityLabel="Finnox 密钥"
            secureTextEntry
            autoCapitalize="none"
            autoCorrect={false}
            autoComplete="off"
            importantForAutofill="no"
            maxLength={1536}
            placeholder={
              data.config.finnoxReady
                ? "输入新密钥以替换"
                : "输入自己的 Finnox API 密钥"
            }
            placeholderTextColor={C.placeholder}
          />
          <Button
            title={data.config.finnoxReady ? "更新密钥" : "保存密钥"}
            disabled={busy || !secret.trim()}
            onPress={() => void changeKey(secret.trim())}
          />
          {data.config.finnoxReady && (
            <Button
              title="移除密钥"
              secondary
              disabled={busy}
              onPress={() => void changeKey("")}
            />
          )}
          {!!keyMessage && <Text style={u.hint}>{keyMessage}</Text>}
        </View>
      )}
      {process.env.EXPO_PUBLIC_PERSONAL !== "1" && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="亲密关系分享设置"
            accessibilityState={{ expanded: sharingOpen }}
            onPress={() => setSharingOpen(!sharingOpen)}
            style={{ paddingVertical: 12 }}
          >
            <Text style={u.rowTitle}>
              亲密关系分享 {sharingOpen ? "−" : "+"}
            </Text>
            <Text style={u.rowSubtitle}>
              {data.user.statusSharingEnabled ? "已开启" : "已关闭"}
            </Text>
          </Pressable>
          {sharingOpen && (
            <>
              <ToggleRow
                title="与好友共享我的情绪状态"
                subtitle="仅共享心情和短句，有效期 24 小时"
                value={!!data.user.statusSharingEnabled}
                onChange={(v) => {
                  if (busy) return;
                  void update({ statusSharingEnabled: v });
                }}
              />
              <Text style={[u.fieldLabel, { marginTop: 20 }]}>
                哪些好友可以看见我的状态
              </Text>
              {data.spaces.map((space) => (
                <Pressable
                  key={space.id}
                  accessibilityRole="checkbox"
                  accessibilityState={{
                    checked: (data.user.statusSpaceIds || []).includes(
                      space.id,
                    ),
                  }}
                  accessibilityLabel={space.name}
                  disabled={busy}
                  onPress={() => {
                    const ids = data.user.statusSpaceIds || [];
                    void update({
                      statusSpaceIds: ids.includes(space.id)
                        ? ids.filter((id) => id !== space.id)
                        : [...ids, space.id],
                    });
                  }}
                  style={s.audience}
                >
                  <View
                    style={[
                      s.kindDot,
                      { backgroundColor: KINDS[space.kind].color },
                    ]}
                  >
                    <Text style={{ color: "white", fontSize: 16 }}>
                      {space.kind === "couple"
                        ? "♡"
                        : space.kind === "friends"
                          ? "✿"
                          : "⌂"}
                    </Text>
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={u.rowTitle}>{space.name}</Text>
                    <Text style={u.rowSubtitle}>{KINDS[space.kind].label}</Text>
                  </View>
                  <View
                    style={[
                      s.checkbox,
                      (data.user.statusSpaceIds || []).includes(space.id) && {
                        backgroundColor: C.primary,
                        borderColor: C.primary,
                      },
                    ]}
                  >
                    {(data.user.statusSpaceIds || []).includes(space.id) && (
                      <Check size={14} color="white" />
                    )}
                  </View>
                </Pressable>
              ))}
              <Text style={[u.hint, { marginTop: 15 }]}>
                关闭状态共享不会撤回已分享的日记。
              </Text>
            </>
          )}
        </>
      )}
      {error && <Text style={u.error}>{error}</Text>}
    </Sheet>
  );
}
export function DetailPanel({
  note,
  initialAnalysisOpen = false,
  embedded = false,
  data,
  onClose,
  refresh,
  notify,
  onOpenNote,
}: {
  onOpenNote: (n: Note) => void;
  note: Note;
  initialAnalysisOpen?: boolean;
  embedded?: boolean;
  data: State;
  onClose: () => void;
  refresh: () => Promise<void>;
  notify: (v: string) => void;
}) {
  const [seekRequest, setSeekRequest] = useState<SeekRequest | undefined>();
  const detailScroll = useRef<ScrollViewInstance>(null);
  const revealedClip = useRef<number | null>(null);
  const [analysisOpen, setAnalysisOpen] = useState(initialAnalysisOpen);
  const canAnalyze = note.own && note.analysis?.source === "finnox" && !note.moodOnly;
  const [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [editing, setEditing] = useState(false),
    [analyzeOnSave, setAnalyzeOnSave] = useState(false),
    [title, setTitle] = useState(note.title),
    [body, setBody] = useState(note.body),
    [sharingOpen, setSharingOpen] = useState(false),
    [visibility, setVisibility] = useState(note.visibility),
    [spaceId, setSpaceId] = useState(note.spaceId || data.spaces[0]?.id || "");
  const analyzing = ["queued", "processing"].includes(note.analysis?.status || "");
  const analysisOption = note.type !== "text" && (
    <AnalysisOption
      data={data}
      value={analyzeOnSave}
      onChange={setAnalyzeOnSave}
      busy={busy}
    />
  );
  async function act(path: string, method = "POST", values?: unknown) {
    setError("");
    setBusy(true);
    try {
      await api(path, {
        method,
        ...(values ? { body: JSON.stringify(values) } : {}),
      });
      await refresh();
      return true;
    } catch (e) {
      setError((e as Error).message);
      return false;
    } finally {
      setBusy(false);
    }
  }
  const content = (
    <>
      {canAnalyze && (
        <View style={[a.tabs, { marginBottom: 16 }]}>
          {(
            [
              [false, "日记正文"],
              [true, "情绪分析"],
            ] as const
          ).map(([value, label]) => (
            <Pressable
              key={label}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{ selected: analysisOpen === value }}
              onPress={() => {
                setSeekRequest(undefined);
                setAnalysisOpen(value);
              }}
              style={[a.tab, analysisOpen === value && a.activeTab]}
            >
              <Text
                style={[a.tabText, analysisOpen === value && a.activeTabText]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {canAnalyze && analysisOpen ? (
        <AnalysisView
          note={note}
          onSeek={(start, end) => {
            setSeekRequest({ start, end, id: Date.now() });
            setAnalysisOpen(false);
          }}
        />
      ) : note.moodOnly ? (
        <View style={s.friendHero}>
          {note.mood && <Face mood={note.mood} size={90} />}
          <Text style={s.statusMessage}>
            {note.mood ? MOODS[note.mood].message : note.emotionTags?.join("、") || "今天的心情，慢慢感受"}
          </Text>
          <Text style={u.hint}>对方仅分享了心情。</Text>
        </View>
      ) : (
        <>
          {editing ? (
            <>
              <Field
                label="修改标题"
                value={title}
                onChange={setTitle}
                maxLength={80}
              />
              <Field
                label="修改正文"
                value={body}
                onChange={setBody}
                multiline
              />
              {!note.draft && analysisOption}
              <Button
                title="保存修改"
                loading={busy}
                onPress={async () => {
                  if (
                    await act(`/notes/${note.id}`, "PATCH", {
                      title, body, analyzeOnSave: !note.draft && analyzeOnSave,
                    })
                  ) {
                    setAnalyzeOnSave(false);
                    setEditing(false);
                    notify("修改已保存");
                  }
                }}
              />
            </>
          ) : (
            <>
              {!!note.body && (
                <Text selectable style={s.detailBody}>
                  {note.body}
                </Text>
              )}
              {note.own && (
                <Pressable onPress={() => setEditing(true)} style={s.edit}>
                  <Pencil size={14} color={C.primary} />
                  <Text style={{ fontSize: 13, color: C.primary }}>
                    编辑日记
                  </Text>
                </Pressable>
              )}
            </>
          )}
          {note.mediaUrl &&
            (note.type === "photo" ? (
              <Image
                source={mediaSource(note.mediaUrl)}
                style={s.detailPhoto}
                resizeMode="contain"
              />
            ) : (
              <View
                onLayout={({ nativeEvent }) => {
                  if (!seekRequest || revealedClip.current === seekRequest.id)
                    return;
                  revealedClip.current = seekRequest.id;
                  detailScroll.current?.scrollTo({
                    y: Math.max(0, nativeEvent.layout.y - 16),
                    animated: false,
                  });
                }}
              >
                {note.type === "audio" ? (
                  <AudioPlayer
                    source={mediaSource(note.mediaUrl)}
                    seekRequest={seekRequest}
                  />
                ) : (
                  <VideoPlayer
                    source={mediaSource(note.mediaUrl)}
                    seekRequest={seekRequest}
                  />
                )}
              </View>
            ))}
          {note.own && <NoteEmotionTags note={note} />}
          {!!note.emotionTags?.length && <EmotionTags tags={note.emotionTags} />}
        </>
      )}
      {note.own && (
        <>
          <Reflection
            note={note}
            data={data}
            refresh={refresh}
            notify={notify}
            onOpenNote={onOpenNote}
          />
          <Text style={u.sectionTitle}>这篇日记的心情</Text>
          <MoodPicker
            value={note.mood}
            onChange={(m) =>
              void act(`/notes/${note.id}`, "PATCH", { mood: m })
            }
          />
          {process.env.EXPO_PUBLIC_PERSONAL !== "1" && (
            <>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="管理这篇日记的分享"
                accessibilityState={{ expanded: sharingOpen }}
                onPress={() => setSharingOpen(!sharingOpen)}
                style={{ paddingVertical: 20 }}
              >
                <Text style={u.rowTitle}>
                  {note.visibility === "private"
                    ? "仅自己可见"
                    : note.visibility === "mood"
                      ? "已分享这一篇的情绪"
                      : "已分享这篇日记"}
                </Text>
                <Text style={u.rowSubtitle}>
                  分享设置 {sharingOpen ? "−" : "+"}
                </Text>
              </Pressable>
              {sharingOpen && (
                <>
                  <View style={s.privacyOptions}>
                    {(
                      [
                        ["private", "仅自己"],
                        ["mood", "只分享情绪"],
                        ["full", "分享日记"],
                      ] as const
                    ).map(([value, label]) => (
                      <Pressable
                        key={value}
                        accessibilityRole="button"
                        accessibilityState={{ selected: visibility === value }}
                        disabled={busy}
                        onPress={() => setVisibility(value)}
                        style={[
                          s.option,
                          visibility === value && {
                            backgroundColor: C.selected,
                          },
                        ]}
                      >
                        <Text style={{ fontSize: 12, color: C.primary }}>
                          {label}
                        </Text>
                      </Pressable>
                    ))}
                  </View>
                  {visibility !== "private" && (
                    <>
                      <Text style={[u.fieldLabel, { marginTop: 18 }]}>
                        选择可见的关系空间
                      </Text>
                      {data.spaces.map((space) => (
                        <Pressable
                          key={space.id}
                          accessibilityRole="radio"
                          accessibilityState={{
                            selected: spaceId === space.id,
                          }}
                          onPress={() => setSpaceId(space.id)}
                          style={[
                            s.option,
                            { marginBottom: 8 },
                            spaceId === space.id && {
                              backgroundColor: C.selected,
                            },
                          ]}
                        >
                          <Text style={u.rowSubtitle}>
                            {space.name} · {space.members.length} 人
                          </Text>
                        </Pressable>
                      ))}
                      <Text style={[u.hint, { marginBottom: 14 }]}>
                        所选空间中现在及以后加入的成员可见。分析细节和个人补充始终仅自己可见。
                        {visibility === "mood"
                          ? "原文和附件保持私密。"
                          : "原文和附件也会被分享。"}
                      </Text>
                    </>
                  )}
                  <Button
                    title="保存分享设置"
                    secondary
                    disabled={busy || (visibility !== "private" && !spaceId)}
                    onPress={async () => {
                      if (
                        await act(`/notes/${note.id}`, "PATCH", {
                          visibility,
                          spaceId,
                        })
                      ) {
                        setSharingOpen(false);
                        notify("这一篇的分享设置已更新");
                      }
                    }}
                  />
                </>
              )}
            </>
          )}
          <View style={u.separator} />
          {note.draft ? (
            <>
              {analysisOption}
              <Button
                title="保存为日记"
                loading={busy}
                onPress={async () => {
                  if (
                    await act(`/notes/${note.id}`, "PATCH", { publish: true, analyzeOnSave })
                  ) {
                    notify("已保存为日记");
                    onClose();
                  }
                }}
                icon={<Send size={17} color="white" />}
              />
            </>
          ) : process.env.EXPO_PUBLIC_PERSONAL === "1" &&
            note.type !== "text" ? (
            <View style={{ gap: 10 }}>
              <Button
                title={
                  note.analysis ? "再次进行情绪云分析" : "情绪云分析"
                }
                loading={busy}
                disabled={!data.config.finnoxReady || analyzing}
                onPress={() =>
                  Alert.alert(
                    "确认发送这份附件？",
                    "将把本篇附件发给 Finnox，根据内容分析。媒体可能包含人脸、声音或位置信息。请确认已获相关人员同意。标题、正文和个人补充不会发送。分析可能产生费用。",
                    [
                      { text: "取消", style: "cancel" },
                      {
                        text: "同意并发送",
                        onPress: async () => {
                          if (await act(`/notes/${note.id}/submit-media`)) {
                            setAnalysisOpen(true);
                            notify("媒体分析完成");
                          }
                        },
                      },
                    ],
                  )
                }
              />
              <Text style={u.hint}>
                {!data.config.finnoxReady
                  ? "先在「我的 → 设置」中填写自己的 Finnox 密钥。"
                  : busy || analyzing
                    ? "正在分析，请保持应用在前台。"
                    : note.analysisError || "也可以在设置中开启自动情绪分析。"}
              </Text>
            </View>
          ) : (
            note.type !== "text" && process.env.EXPO_PUBLIC_PERSONAL !== "1" && (
              <Button
                title={note.analysis ? "重新分析情绪" : "情绪云分析"}
                secondary
                disabled={busy || analyzing || !data.config.finnoxReady}
                onPress={() => void act(`/notes/${note.id}/analyze`)}
                icon={<RefreshCw size={17} color={C.primary} />}
              />
            )
          )}
          <View style={{ height: 15 }} />
          <Button
            title="删除这篇日记"
            secondary
            disabled={busy}
            onPress={() =>
              Alert.alert("删除这篇日记？", "日记、分析结果和附件会从当前存储中删除；此操作不会删除 Finnox 云端已接收的数据。", [
                { text: "取消", style: "cancel" },
                {
                  text: "删除",
                  style: "destructive",
                  onPress: async () => {
                    if (await act(`/notes/${note.id}`, "DELETE")) onClose();
                  },
                },
              ])
            }
            icon={<Trash2 size={16} color={C.primary} />}
          />
        </>
      )}
      {error && <Text style={u.error}>{error}</Text>}
    </>
  );
  if (embedded) return content;
  return (
    <Sheet
      scrollRef={detailScroll}
      title={note.moodOnly ? "一份被分享的心情" : note.title}
      subtitle={`${note.authorName} · ${since(note.createdAt)}`}
      onClose={onClose}
    >
      {content}
    </Sheet>
  );
}
export const s = StyleSheet.create({
  friendBack: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    paddingVertical: 12,
    marginBottom: 16,
  },
  friendBackText: { color: C.primary, fontSize: 14 },
  friendNotesTitle: {
    fontSize: 18,
    fontWeight: "600",
    color: C.dark,
    marginTop: 28,
    marginBottom: 18,
  },
  friendNotesEmpty: { color: C.muted, fontSize: 14, paddingBottom: 24 },
  bigFace: { alignItems: "center", padding: 16, marginBottom: 15 },
  privacy: {
    padding: 17,
    borderRadius: 14,
    backgroundColor: C.primarySoft,
    flexDirection: "row",
    gap: 10,
    alignItems: "center",
  },
  privacyText: { flex: 1, fontSize: 12, lineHeight: 21, color: C.primaryInk },
  friendHero: { alignItems: "center", gap: 19, paddingVertical: 22 },
  friendName: {
    fontSize: 22,
    color: C.dark,
    fontWeight: "600",
    marginBottom: 8,
  },
  statusMessage: {
    fontSize: 19,
    color: C.dark,
    fontWeight: "500",
    textAlign: "center",
    lineHeight: 29,
  },
  audience: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 15,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  kindDot: {
    height: 34,
    width: 34,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
  },
  checkbox: {
    width: 21,
    height: 21,
    borderRadius: 6,
    borderWidth: 1,
    borderColor: C.outline,
    alignItems: "center",
    justifyContent: "center",
  },
  inviteHearts: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 0,
    marginVertical: 25,
  },
  inviteTitle: {
    fontSize: 23,
    fontWeight: "600",
    color: C.dark,
    textAlign: "center",
    marginBottom: 18,
  },
  spaceChoice: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 18,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 14,
    marginBottom: 12,
  },
  linkBox: {
    backgroundColor: C.surface,
    padding: 16,
    borderRadius: 12,
    marginVertical: 19,
  },
  detailBody: { fontSize: 17, lineHeight: 29, color: C.text },
  detailPhoto: {
    height: 300,
    width: "100%",
    borderRadius: 15,
    backgroundColor: C.surface,
    marginVertical: 15,
  },
  analysis: {
    padding: 17,
    borderRadius: 14,
    backgroundColor: C.surface,
    marginTop: 18,
  },
  analysisText: {
    fontSize: 14,
    lineHeight: 25,
    color: C.muted,
    marginTop: 10,
  },
  edit: { flexDirection: "row", gap: 5, alignItems: "center", marginTop: 15 },
  privacyOptions: { flexDirection: "row", gap: 8 },
  option: {
    flex: 1,
    alignItems: "center",
    paddingVertical: 13,
    borderRadius: 9,
    backgroundColor: C.surface,
  },
});
