import React, { useState, useEffect, useCallback } from "react";
import {
  View,
  Text,
  TextInput,
  Pressable,
  Image,
  StyleSheet,
  AppState,
} from "react-native";
import {
  Type,
  Image as ImageIcon,
  Video,
  Mic,
  Camera,
  FolderOpen,
  Square,
  X,
  LockKeyhole,
  ChevronDown,
  Send,
  FileText,
} from "lucide-react-native";
import * as ImagePicker from "expo-image-picker";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as DocumentPicker from "expo-document-picker";
import { File } from "expo-file-system";
import { validateMediaFile } from "./mediaFile";
import {
  useAudioRecorder,
  useAudioRecorderState,
  RecordingPresets,
  AudioModule,
  setAudioModeAsync,
} from "expo-audio";
import { Sheet, Button, MoodPicker, ToggleRow, IconButton, s as u } from "./ui";
import { AnalysisOption } from "./AnalysisOption";
import {
  State,
  Mood,
  MediaType,
  Attachment,
  Visibility,
  COLORS as C,
  KINDS,
} from "./types";
import { saveNote } from "./api";
import { AudioPlayer, VideoPlayer } from "./Media";
const TYPES = {
  text: { label: "文字", Icon: Type },
  photo: { label: "照片", Icon: ImageIcon },
  video: { label: "视频", Icon: Video },
  audio: { label: "声音", Icon: Mic },
};
export default function Composer({
  data,
  onClose,
  onSaved,
}: {
  data: State;
  onClose: () => void;
  onSaved: (message: string, draft: boolean) => Promise<void>;
}) {
  const [type, setType] = useState<MediaType>("text"),
    [title, setTitle] = useState(""),
    [body, setBody] = useState(""),
    [mood, setMood] = useState<Mood | null>(null),
    [file, setFile] = useState<Attachment | null>(null),
    [visibility, setVisibility] = useState<Visibility>("private"),
    [sharingOpen, setSharingOpen] = useState(false),
    [space, setSpace] = useState(data.spaces[0]?.id || ""),
    [analyzeOnSave, setAnalyzeOnSave] = useState(false),
    [updateStatus, setUpdateStatus] = useState(true),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  const recorder = useAudioRecorder(RecordingPresets.HIGH_QUALITY),
    recording = useAudioRecorderState(recorder);
  const attach = useCallback(async (asset: Attachment) => {
    const source = new File(asset.uri);
    const media = await validateMediaFile(source, asset.type, asset.mimeType, asset.name);
    setAnalyzeOnSave(false);
    setFile({
      ...asset,
      name: /\.[^./\\]+$/.test(asset.name)
        ? asset.name
        : `${asset.name || "attachment"}.${media.extension}`,
      mimeType: media.mimeType,
      size: media.size,
    });
  }, []);
  async function pick(camera = false) {
    setError("");
    try {
      if (type === "audio") {
        const result = await DocumentPicker.getDocumentAsync({
          type: "audio/*",
          copyToCacheDirectory: true,
        });
        if (!result.canceled) {
          const a = result.assets[0];
          await attach({
            uri: a.uri,
            name: a.name,
            mimeType: a.mimeType || "",
            size: a.size,
            type: "audio",
          });
        }
        return;
      }
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted)
          throw new Error("需要相机权限才能拍摄，你也可以从相册选择。");
      }
      const options: ImagePicker.ImagePickerOptions = {
        mediaTypes: type === "photo" ? ["images"] : ["videos"],
        quality: 1,
        videoMaxDuration: 60,
      };
      const result = camera
        ? await ImagePicker.launchCameraAsync(options)
        : await ImagePicker.launchImageLibraryAsync(options);
      if (result.canceled) return;
      const asset = result.assets[0];
      if (type === "photo") {
        const context = ImageManipulator.manipulate(asset.uri);
        if (asset.width > 2000) context.resize({ width: 2000 });
        const rendered = await context.renderAsync();
        const converted = await rendered.saveAsync({
          format: SaveFormat.JPEG,
          compress: 0.85,
        });
        await attach({
          uri: converted.uri,
          name: "moment.jpg",
          mimeType: "image/jpeg",
          type: "photo",
        });
      } else
        await attach({
          uri: asset.uri,
          name: asset.fileName || new File(asset.uri).name,
          mimeType: asset.mimeType || "",
          size: asset.fileSize,
          type: "video",
        });
    } catch (e) {
      setError((e as Error).message);
    }
  }
  async function record() {
    try {
      const permission = await AudioModule.requestRecordingPermissionsAsync();
      if (!permission.granted)
        throw new Error("麦克风权限未开启，也可以选择已有音频。");
      await setAudioModeAsync({
        allowsRecording: true,
        playsInSilentMode: true,
      });
      await recorder.prepareToRecordAsync();
      recorder.record();
      setError("");
    } catch (e) {
      setError((e as Error).message);
    }
  }
  const stop = useCallback(async () => {
    try {
      await recorder.stop();
      await setAudioModeAsync({ allowsRecording: false });
      if (recorder.uri)
        await attach({
          uri: recorder.uri,
          name: "心情录音.m4a",
          mimeType: "audio/mp4",
          type: "audio",
        });
    } catch (e) {
      setError((e as Error).message);
    }
  }, [recorder, attach]);

  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active" && recorder.isRecording) void stop();
    });
    return () => {
      sub.remove();
      if (recorder.isRecording) void recorder.stop();
      void setAudioModeAsync({ allowsRecording: false });
    };
  }, [recorder, stop]);
  async function save(draft = false) {
    setBusy(true);
    setError("");
    try {
      await saveNote(
        {
          type,
          title,
          body,
          mood: mood || "",
          visibility,
          spaceId: space,
          updateStatus: String(updateStatus),
          draft: String(draft),
          analyzeOnSave: String(!draft && !!file && analyzeOnSave),
        },
        file,
      );
      await onSaved(draft ? "草稿已保存" : "日记已保存", draft);
      onClose();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  const valid =
    (body.trim() || file) &&
    (type === "text" || file) &&
    !recording.isRecording;
  return (
    <Sheet
      title={
        <View style={s.types}>
          {(Object.keys(TYPES) as MediaType[]).map((t) => {
            const Icon = TYPES[t].Icon;
            return (
              <Pressable
                key={t}
                accessibilityRole="button"
                accessibilityLabel={`选择${TYPES[t].label}`}
                accessibilityState={{ selected: type === t }}
                disabled={recording.isRecording || busy}
                onPress={() => {
                  setType(t);
                  setFile(null);
                }}
                style={[s.type, type === t && s.selectedType]}
              >
                <Icon size={21} color={type === t ? C.white : C.icon} />
                <Text
                  style={[
                    s.typeLabel,
                    type === t && { color: C.white, fontWeight: "600" },
                  ]}
                >
                  {TYPES[t].label}
                </Text>
              </Pressable>
            );
          })}
        </View>
      }
      onClose={() => {
        if (!busy && !recording.isRecording) onClose();
      }}
      footer={
        <View style={{ flex: 1, gap: 12 }}>
          {!!error && (
            <Text accessibilityRole="alert" style={[u.error, { marginTop: 0 }]}>
              {error}
            </Text>
          )}
          <View style={{ flexDirection: "row", gap: 12 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="存草稿"
                secondary
                disabled={!valid || busy}
                onPress={() => save(true)}
                icon={<FileText size={17} color={C.primary} />}
              />
            </View>
            <View style={{ flex: 1.4 }}>
              <Button
                title="保存日记"
                loading={busy}
                disabled={!valid}
                onPress={() => save()}
                icon={<Send size={17} color="white" />}
              />
            </View>
          </View>
        </View>
      }
    >
      <TextInput
        accessibilityLabel="日记标题"
        autoCorrect={false}
        autoCapitalize="none"
        onChangeText={setTitle}
        placeholder="标题（选填）"
        placeholderTextColor={C.placeholder}
        selectionColor={C.primary}
        maxLength={80}
        style={s.titleInput}
      />
      <TextInput
        accessibilityLabel="日记正文"
        onChangeText={setBody}
        placeholder="今天发生了什么？"
        placeholderTextColor={C.placeholder}
        selectionColor={C.primary}
        multiline
        maxLength={10000}
        style={s.bodyInput}
      />
      {type !== "text" &&
        (file ? (
          <View>
            <View style={s.fileHead}>
              <Text style={u.hint}>{file.name}</Text>
              <IconButton label="移除附件" onPress={() => setFile(null)}>
                <X size={17} color={C.muted} />
              </IconButton>
            </View>
            {type === "photo" ? (
              <Image source={{ uri: file.uri }} style={s.photo} />
            ) : type === "audio" ? (
              <AudioPlayer source={{ uri: file.uri }} />
            ) : (
              <VideoPlayer source={{ uri: file.uri }} />
            )}
          </View>
        ) : (
          <View style={s.upload}>
            <View style={s.uploadIcon}>
              {type === "audio" ? (
                <Mic size={30} color={C.primary} />
              ) : type === "video" ? (
                <Video size={30} color={C.primary} />
              ) : (
                <ImageIcon size={30} color={C.primary} />
              )}
            </View>
            <Text style={s.uploadTitle}>
              {recording.isRecording
                ? `正在录音 ${Math.floor(recording.durationMillis / 1000)}″`
                : `把这一刻的${TYPES[type].label}留下来`}
            </Text>
            {type === "video" && <Text style={u.hint}>最多 100 MB</Text>}
            <View style={s.uploadButtons}>
              {recording.isRecording ? (
                <Button
                  title="结束录音"
                  onPress={() => void stop()}
                  icon={<Square size={16} color="white" />}
                />
              ) : (
                <>
                  <Button
                    title={type === "audio" ? "选择音频" : "从相册选择"}
                    secondary
                    onPress={() => void pick()}
                    icon={<FolderOpen size={16} color={C.primary} />}
                  />
                  <Button
                    title={type === "audio" ? "开始录音" : "拍摄"}
                    onPress={() =>
                      type === "audio" ? void record() : void pick(true)
                    }
                    icon={
                      type === "audio" ? (
                        <Mic size={16} color="white" />
                      ) : (
                        <Camera size={16} color="white" />
                      )
                    }
                  />
                </>
              )}
            </View>
          </View>
        ))}
      <View style={u.separator} />
      <Text style={u.fieldLabel}>此刻的心情（选填）</Text>
      <MoodPicker
        value={mood}
        onChange={(m) => setMood(mood === m ? null : m)}
      />
      <ToggleRow
        title="记入当前心情"
        subtitle={
          data.user.statusSharingEnabled && updateStatus
            ? "即使日记私密，心情仍会与授权好友共享。"
            : undefined
        }
        value={updateStatus}
        onChange={setUpdateStatus}
      />
      {file && type !== "text" && (
        <AnalysisOption
          data={data}
          value={analyzeOnSave}
          onChange={setAnalyzeOnSave}
          busy={busy}
        />
      )}
      {process.env.EXPO_PUBLIC_PERSONAL !== "1" && (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="分享设置（可选）"
            accessibilityState={{ expanded: sharingOpen }}
            onPress={() => setSharingOpen(!sharingOpen)}
            style={{
              flexDirection: "row",
              alignItems: "center",
              justifyContent: "space-between",
              paddingVertical: 18,
            }}
          >
            <Text style={u.rowTitle}>分享设置</Text>
            <View
              style={{ flexDirection: "row", alignItems: "center", gap: 6 }}
            >
              {visibility === "private" && (
                <LockKeyhole size={14} color={C.muted} />
              )}
              <Text style={u.hint}>
                {visibility === "private"
                  ? "仅自己可见"
                  : visibility === "mood"
                    ? "只分享情绪"
                    : "分享日记"}
              </Text>
              <ChevronDown size={16} color={C.muted} />
            </View>
          </Pressable>
          {sharingOpen && (
            <>
              <View style={s.visibility}>
                {(
                  [
                    ["private", "仅自己"],
                    ["mood", "只分享情绪"],
                    ["full", "分享日记"],
                  ] as const
                ).map(([key, label]) => (
                  <Pressable
                    key={key}
                    accessibilityRole="button"
                    accessibilityLabel={label}
                    onPress={() => setVisibility(key)}
                    style={[s.visButton, visibility === key && s.visActive]}
                  >
                    <Text
                      style={[
                        s.visText,
                        visibility === key && { color: C.primary },
                      ]}
                    >
                      {label}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {visibility !== "private" && (
                <View style={s.spaces}>
                  {data.spaces.map((group) => (
                    <Pressable
                      key={group.id}
                      accessibilityRole="button"
                      accessibilityLabel={`分享到${group.name}`}
                      onPress={() => setSpace(group.id)}
                      style={[
                        s.space,
                        space === group.id && { backgroundColor: C.selected },
                      ]}
                    >
                      <Text
                        style={{
                          fontSize: 12,
                          color: space === group.id ? C.primary : C.muted,
                        }}
                      >
                        {KINDS[group.kind].label} · {group.name}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              )}
              {visibility !== "private" && (
                <Text style={[u.hint, { marginTop: 12 }]}>
                  {visibility === "mood" ? "仅心情" : "正文和附件"}
                  对所选分组现在和以后加入的成员可见。
                </Text>
              )}
            </>
          )}
        </>
      )}
    </Sheet>
  );
}
const s = StyleSheet.create({
  types: {
    flexDirection: "row",
    backgroundColor: C.surface,
    borderRadius: 16,
    padding: 5,
    gap: 3,
  },
  type: {
    flex: 1,
    paddingVertical: 11,
    alignItems: "center",
    gap: 7,
    borderRadius: 12,
  },
  selectedType: {
    backgroundColor: C.primary,
  },
  typeLabel: { fontSize: 13, color: C.muted },
  titleInput: {
    fontSize: 22,
    fontWeight: "600",
    paddingTop: 0,
    paddingBottom: 12,
    color: C.dark,
  },
  bodyInput: {
    fontSize: 17,
    lineHeight: 29,
    minHeight: 135,
    textAlignVertical: "top",
    color: C.text,
    marginBottom: 18,
  },
  upload: {
    padding: 20,
    borderWidth: 1,
    borderColor: C.outline,
    borderStyle: "dashed",
    borderRadius: 16,
    alignItems: "center",
    gap: 10,
    backgroundColor: C.surface,
  },
  uploadIcon: {
    width: 55,
    height: 55,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 18,
    backgroundColor: C.primarySoft,
  },
  uploadTitle: { fontSize: 16, color: C.primaryInk, fontWeight: "500" },
  uploadButtons: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
  },
  photo: { height: 230, width: "100%", borderRadius: 16 },
  fileHead: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  visibility: { flexDirection: "row", gap: 8 },
  visButton: {
    flex: 1,
    paddingVertical: 12,
    borderRadius: 10,
    alignItems: "center",
    borderWidth: 1,
    borderColor: C.line,
  },
  visActive: { borderColor: C.selectedLine, backgroundColor: C.primarySoft },
  visText: { fontSize: 12, color: C.muted },
  spaces: { flexDirection: "row", flexWrap: "wrap", gap: 7, marginTop: 12 },
  space: { padding: 9, borderRadius: 8, backgroundColor: C.surface },
});
