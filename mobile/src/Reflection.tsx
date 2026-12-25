import React, { useState } from "react";
import { View, Text, TextInput, Pressable, TextInputProps } from "react-native";
import {
  customList,
  relatedNotes,
  hasCompletedAnalysis,
} from "../../shared/insights.mjs";
import {
  Note,
  State,
  Mood,
  SelfReport,
  COLORS as C,
} from "./types";
import { Button, MoodPicker, s as u } from "./ui";
import { a } from "./Analysis";
import { patch } from "./api";
// Keep native editing stable while the parent updates its draft on each keystroke.
// A changing defaultValue also causes native text synchronization in React Native.
function DiaryInput({
  initialValue,
  ...props
}: Omit<TextInputProps, "value" | "defaultValue"> & { initialValue: string }) {
  const [seed] = useState(initialValue);
  return <TextInput {...props} defaultValue={seed} />;
}
const preferences = [
  ["listen", "想被倾听", "我想先把话说完，暂时不用给建议。"],
  ["company", "想有人陪", "如果方便，陪我待一会儿吧。"],
  ["space", "想独处", "我想先安静一会儿，准备好再聊。"],
  ["advice", "想听建议", "我愿意听听你的想法，帮我一起理一理。"],
] as const;
export function Reflection({
  note,
  data,
  refresh,
  notify,
  onOpenNote,
}: {
  note: Note;
  data: State;
  refresh: () => Promise<void>;
  notify: (s: string) => void;
  onOpenNote: (n: Note) => void;
}) {
  const [open, setOpen] = useState(false),
    [tags, setTags] = useState(note.selfReport?.tags.join("，") || ""),
    [reflection, setReflection] = useState(note.selfReport?.reflection || ""),
    [support, setSupport] = useState<SelfReport["supportPreference"]>(
      note.selfReport?.supportPreference || "",
    ),
    [busy, setBusy] = useState(false),
    [message, setMessage] = useState(""),
    [error, setError] = useState(""),
    [statusDraft, setStatusDraft] = useState<string | null>(null),
    [draftVersion, setDraftVersion] = useState(0),
    [statusMood, setStatusMood] = useState<Mood | null>(note.mood);
  const related = relatedNotes(note, data.notes),
    question = hasCompletedAnalysis(note)
      ? customList(note.analysis, "reflection_question")[0]
      : undefined;
  const expressedNeed = hasCompletedAnalysis(note)
    ? customList(note.analysis, "expressed_needs")[0]
    : undefined;
  async function perform(action: () => Promise<unknown>, success: string) {
    setBusy(true);
    setError("");
    setMessage("");
    try {
      await action();
      await refresh();
      setMessage(success);
      notify(success);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <View style={{ gap: 15, marginVertical: 12 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel="补充我的感受"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={a.between}
      >
        <Text style={a.title}>补充我的感受</Text>
        <Text style={a.title}>{open ? "−" : "+"}</Text>
      </Pressable>
      {open && (
        <>
          <Text style={u.fieldLabel}>我的感受（最多 5 个，用逗号分开）</Text>
          <DiaryInput
            autoCorrect={false}
            accessibilityLabel="我的感受标签"
            initialValue={tags}
            onChangeText={setTags}
            placeholder="比如：委屈、失望、又有一点释然"
            placeholderTextColor={C.placeholder}
            maxLength={104}
            style={u.input}
          />
          {question && <Text style={a.body}>{question}</Text>}
          <DiaryInput
            accessibilityLabel="写给自己的回应"
            initialValue={reflection}
            onChangeText={setReflection}
            placeholder="我自己的理解，或想对自己说的话…"
            placeholderTextColor={C.placeholder}
            maxLength={1000}
            multiline
            style={[
              u.input,
              { minHeight: 110, textAlignVertical: "top", lineHeight: 24 },
            ]}
          />
          <Text style={a.heading}>现在更希望怎样被陪伴？</Text>
          <View style={a.wrap}>
            {preferences.map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="radio"
                accessibilityLabel={label}
                accessibilityState={{ selected: support === value }}
                onPress={() => setSupport(support === value ? "" : value)}
                style={[a.segment, support === value && a.selectedSegment]}
              >
                <Text style={a.small}>{label}</Text>
              </Pressable>
            ))}
          </View>
          <Button
            title="保存我的感受"
            loading={busy}
            onPress={() => {
              const values = [
                ...new Set(
                  tags
                    .split(/[,，、\n]/)
                    .map((v) => v.trim())
                    .filter(Boolean),
                ),
              ];
              if (values.length > 5 || values.some((v) => v.length > 20)) {
                setError("最多 5 个感受，每个不超过 20 字。");
                return;
              }
              void perform(
                () =>
                  patch(`/notes/${note.id}`, {
                    selfReport: {
                      tags: values,
                      reflection,
                      supportPreference: support,
                    },
                  }),
                "我的感受已保存",
              );
            }}
          />
          {!!support && !note.draft && (
            <Button
              title="用我的陪伴偏好起草状态"
              secondary
              onPress={() => {
                setDraftVersion((v) => v + 1);
                setStatusDraft(
                  preferences.find((p) => p[0] === support)?.[2] || "",
                );
                setStatusMood(note.mood);
              }}
            />
          )}
          {!!expressedNeed && !note.draft && (
            <Button
              title="用分析中的需要起草状态"
              secondary
              onPress={() => {
                setDraftVersion((v) => v + 1);
                setStatusDraft(expressedNeed.slice(0, 60));
                setStatusMood(note.mood);
              }}
            />
          )}
          {statusDraft !== null && (
            <View style={a.card}>
              <Text style={a.heading}>编辑心情状态</Text>
              <MoodPicker value={statusMood} onChange={setStatusMood} />
              <DiaryInput
                key={draftVersion}
                accessibilityLabel="待确认的心情状态"
                initialValue={statusDraft}
                onChangeText={setStatusDraft}
                maxLength={60}
                style={u.input}
              />
              <Text style={a.small}>
                {data.user.statusSharingEnabled &&
                data.user.statusSpaceIds.length
                  ? `确认后共享给：${data.spaces
                      .filter((s) => data.user.statusSpaceIds.includes(s.id))
                      .map((s) => s.name)
                      .join("、")}。`
                  : "仅自己可见。"}
                24 小时后过期。
              </Text>
              <Button
                title="确认更新此刻状态"
                loading={busy}
                disabled={!statusMood || !statusDraft.trim()}
                onPress={() =>
                  void perform(async () => {
                    await patch("/status", {
                      mood: statusMood,
                      message: statusDraft,
                    });
                    setDraftVersion((v) => v + 1);
                    setStatusDraft(null);
                  }, "心情状态已确认更新")
                }
              />
            </View>
          )}
        </>
      )}
      {!!message && (
        <Text accessibilityLiveRegion="polite" style={a.small}>
          {message}
        </Text>
      )}
      {!!error && <Text style={u.error}>{error}</Text>}
      {related.length > 0 && (
        <View style={{ gap: 9, marginTop: 12 }}>
          <Text style={a.heading}>相关日记</Text>
          {related.map(({ note: n, matches }) => (
            <Pressable
              key={n.id}
              accessibilityRole="button"
              accessibilityLabel={`重读${n.title}`}
              onPress={() => onOpenNote(n)}
              style={a.segment}
            >
              <Text style={a.heading}>{n.title || "无题日记"}</Text>
              <Text style={a.small}>
                {n.date} · {matches.join("、")}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
    </View>
  );
}
