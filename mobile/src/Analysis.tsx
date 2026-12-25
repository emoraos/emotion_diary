import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { Sparkles, LockKeyhole, Play, ChevronRight } from "lucide-react-native";
import {
  aggregateEmotions,
  entryReading,
  noteEmotions,
  UNKNOWN_TAG,
} from "../../shared/insights.mjs";
import { Note, Emotion, MOODS, COLORS as C } from "./types";
import { Button } from "./ui";

const palette = Object.values(MOODS).map((mood) => mood.accent);
export function emotionColor(tag: string) {
  const index = Array.from(tag).reduce((sum, c) => sum + c.charCodeAt(0), 0);
  return palette[index % palette.length];
}
export function EmotionTags({ tags }: { tags: string[] }) {
  return (
    <View style={a.wrap}>
      {tags.map((tag) => (
        <View
          key={tag}
          style={[a.tag, { backgroundColor: emotionColor(tag) + "19" }]}
        >
          <View style={[a.dot, { backgroundColor: emotionColor(tag) }]} />
          <Text style={a.tagText}>{tag}</Text>
        </View>
      ))}
    </View>
  );
}
export function NoteEmotionTags({ note }: { note: Note }) {
  const emotions = noteEmotions(note);
  if (!emotions.length) return null;
  return (
    <View style={{ marginTop: 14 }}>
      <EmotionTags tags={emotions.map((e) => e.tag)} />
    </View>
  );
}
const metric = (v: unknown): number | null =>
  typeof v === "number" && Number.isFinite(v) && v >= 0 && v <= 1 ? v : null;
function EmotionRows({ emotions }: { emotions: Emotion[] }) {
  return (
    <View style={{ gap: 16 }}>
      {emotions.map((emotion, i) => {
        const intensity = metric(emotion.intensity),
          confidence = metric(emotion.confidence);
        return (
          <View key={emotion.tag + i} style={{ gap: 6 }}>
            <View style={a.between}>
              <Text style={a.heading}>{emotion.tag}</Text>
              <Text style={a.small}>
                强度 {intensity === null ? "未提供" : intensity.toFixed(2)}
              </Text>
            </View>
            {intensity !== null && (
              <View style={a.track}>
                <View
                  style={[
                    a.fill,
                    {
                      width: `${intensity * 100}%`,
                      backgroundColor: emotionColor(emotion.tag),
                    },
                  ]}
                />
              </View>
            )}
            <Text style={a.small}>
              判断把握 {confidence === null ? "未提供" : confidence.toFixed(2)}
              {confidence !== null && confidence < 0.6
                ? " · 存在较多不确定性"
                : ""}
            </Text>
          </View>
        );
      })}
    </View>
  );
}
export const timeLabel = (v: number) =>
  `${Math.floor(Math.max(0, v) / 60)}:${String(Math.floor(Math.max(0, v) % 60)).padStart(2, "0")}`;
function VisualEvidence({ explanation }: { explanation: string }) {
  const [open, setOpen] = useState(false);
  return (
    <View style={{ gap: 8 }}>
      <Pressable
        accessibilityRole="button"
        accessibilityState={{ expanded: open }}
        onPress={() => setOpen(!open)}
        style={a.between}
      >
        <Text style={a.heading}>{open ? "收起" : "查看"}AI 解读</Text>
        <Text style={a.heading}>{open ? "−" : "＋"}</Text>
      </Pressable>
      {open && (
        <Text selectable style={a.evidence}>
          {explanation}
        </Text>
      )}
    </View>
  );
}
export function AnalysisView({
  note,
  onSeek,
}: {
  note: Note;
  onSeek?: (start: number, end: number) => void;
}) {
  const [tab, setTab] = useState("reading"),
    [index, setIndex] = useState(0);
  const analysis = note.analysis;
  if (analysis?.source !== "finnox" || !note.own) return null;
  const segments = analysis.segments || [],
    segment = segments[Math.min(index, segments.length - 1)];
  const emotions = aggregateEmotions(analysis),
    complete = analysis.status === "completed";
  const reading = entryReading(note);
  const visual = note.type === "photo" || note.type === "video";
  const rich = complete && segments.length > 0;
  const intent = analysis.speaker_intent;
  const intentConfidence = metric(intent?.confidence);
  const statusText =
    analysis.status === "needs_setup"
      ? "日记已保存，情绪分析暂不可用。"
      : ["queued", "processing"].includes(analysis.status)
        ? "正在分析…"
        : analysis.status === "paused"
          ? "分析已暂停，可在日记详情中手动重试。"
          : analysis.error || "服务繁忙，请稍后再试";
  return (
    <View style={a.card}>
      <View style={a.between}>
        <View style={a.inline}>
          <Sparkles size={17} color={C.primary} />
          <Text style={a.title}>
            这篇日记的情绪分析
          </Text>
        </View>
        <LockKeyhole size={14} color={C.muted} />
      </View>
      {rich ? (
        <Text style={a.small}>
          AI 解读 · 仅自己可见
        </Text>
      ) : null}
      {!complete && <Text style={a.body}>{statusText}</Text>}
      {complete && !rich && (
        <Text style={a.body}>
          {reading.summary || "暂时无法解读这篇日记"}
        </Text>
      )}
      {rich && (
        <>
          <View style={a.tabs}>
            {[
              ["reading", "读懂这篇"],
              ["segments", "回看依据"],
              ["feelings", "情绪细节"],
            ].map(([value, label]) => (
              <Pressable
                key={value}
                accessibilityRole="tab"
                accessibilityLabel={label}
                accessibilityState={{ selected: tab === value }}
                onPress={() => setTab(value)}
                style={[a.tab, tab === value && a.activeTab]}
              >
                <Text style={[a.tabText, tab === value && a.activeTabText]}>
                  {label}
                </Text>
              </Pressable>
            ))}
          </View>
          {tab === "reading" && (
            <>
              {!!reading.summary && (
                <View style={a.readingLead}>
                  <Text style={a.heading}>这篇里值得留意的</Text>
                  <Text selectable style={a.body}>
                    {reading.summary}
                  </Text>
                </View>
              )}
              {!!reading.needs.length && (
                <View style={a.need}>
                  <Text style={a.heading}>内容中表达的需要</Text>
                  {reading.needs.map((item) => (
                    <Text key={item} selectable style={a.body}>
                      {item}
                    </Text>
                  ))}
                </View>
              )}
              {!!reading.events.length && (
                <View style={a.clue}>
                  <Text style={a.heading}>相关事件</Text>
                  {reading.events.map((item) => (
                    <Text key={item} style={a.body}>
                      {item}
                    </Text>
                  ))}
                </View>
              )}
              {!!reading.timeline.length && (
                <View style={{ gap: 10 }}>
                  <Text style={a.heading}>
                    {note.type === "photo" ? "画面情绪" : "情绪变化"}
                  </Text>
                  {reading.timeline.map((item) => (
                    <Pressable
                      key={item.index}
                      accessibilityRole="button"
                      accessibilityLabel={`片段${item.index + 1}，${item.tag}。${item.excerptSource}：${item.excerpt}。查看判断依据`}
                      onPress={() => {
                        setIndex(item.index);
                        setTab("segments");
                      }}
                      style={a.readingStep}
                    >
                      <View style={a.between}>
                        <View style={a.inline}>
                          <View
                            style={[
                              a.dot,
                              { backgroundColor: emotionColor(item.tag) },
                            ]}
                          />
                          <Text style={a.heading}>{item.tag}</Text>
                        </View>
                        <View style={a.inline}>
                          <Text style={a.small}>
                            {note.type === "photo"
                              ? "画面"
                              : item.start !== null && item.end !== null
                                ? `${timeLabel(item.start)}–${timeLabel(item.end)}`
                                : `片段 ${item.index + 1}`}
                          </Text>
                          <ChevronRight size={14} color={C.primary} />
                        </View>
                      </View>
                      {!!item.excerpt && (
                        <Text numberOfLines={3} style={a.body}>
                          {item.excerptSource === "日记原文"
                            ? `“${item.excerpt}”`
                            : item.excerpt}
                        </Text>
                      )}
                      {!!item.excerpt && (
                        <Text style={a.small}>
                          {item.excerptSource === "日记原文"
                            ? "日记原文"
                            : "AI 转述"}
                        </Text>
                      )}
                    </Pressable>
                  ))}
                </View>
              )}
              {!!reading.actions.length && (
                <View style={a.clue}>
                  <Text style={a.heading}>尝试过的事</Text>
                  {reading.actions.map((item) => (
                    <Text key={item} style={a.body}>
                      {item}
                    </Text>
                  ))}
                </View>
              )}
              {!!reading.question && (
                <View style={a.need}>
                  <Text style={a.heading}>可以接着写的一句</Text>
                  <Text selectable style={a.body}>
                    {reading.question}
                  </Text>
                </View>
              )}
            </>
          )}
          {tab === "feelings" && (
            <>
              <EmotionRows emotions={emotions} />
              {!emotions.length && (
                <Text style={a.body}>这份记录还不足以判断情绪。</Text>
              )}
              {intent?.label && !UNKNOWN_TAG.test(intent.label) && (
                <View style={a.clue}>
                  <Text style={a.heading}>表达意图 · {intent.label}</Text>
                  <Text style={a.body}>{intent.explanation || ""}</Text>
                  {intentConfidence !== null && (
                    <Text style={a.small}>
                      判断把握 {intentConfidence.toFixed(2)}
                    </Text>
                  )}
                </View>
              )}
            </>
          )}
          {tab === "segments" && (
            <>
              <View style={{ gap: 8 }}>
                {segments.map((seg, i) => (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={`片段${i + 1} ${seg.primary_tag || seg.label || "待判断"}`}
                    accessibilityState={{ selected: index === i }}
                    onPress={() => setIndex(i)}
                    style={[a.segment, index === i && a.selectedSegment]}
                  >
                    <Text style={a.small}>
                      {note.type === "photo"
                        ? "这一张照片"
                        : `${timeLabel(seg.start_seconds)} — ${timeLabel(seg.end_seconds)}`}
                    </Text>
                    <Text style={a.heading}>
                      {(
                        seg.emotions?.map((e) => e.tag) || [
                          seg.primary_tag || seg.label,
                        ]
                      ).join(" · ")}
                    </Text>
                  </Pressable>
                ))}
              </View>
              {segment && (
                <>
                  {visual ? (
                    <>
                      {!!reading.timeline[index]?.excerpt && (
                        <View style={a.clue}>
                          <Text style={a.heading}>
                            {reading.timeline[index].excerptSource ===
                            "日记原文"
                              ? "日记原文"
                              : "AI 转述"}
                          </Text>
                          <Text selectable style={a.body}>
                            {reading.timeline[index].excerpt}
                          </Text>
                        </View>
                      )}
                      {!!segment.explanation && (
                        <VisualEvidence
                          key={index}
                          explanation={segment.explanation}
                        />
                      )}
                    </>
                  ) : (
                    <>
                      <Text style={a.heading}>这段判断来自哪里</Text>
                      <Text selectable style={a.evidence}>
                        {segment.explanation || "暂无片段详情"}
                      </Text>
                    </>
                  )}
                  {!!onSeek &&
                    !!note.mediaUrl &&
                    note.type !== "photo" &&
                    segment.end_seconds > segment.start_seconds && (
                      <Button
                        title="回听 / 回看这个片段"
                        secondary
                        icon={<Play size={15} color={C.primary} />}
                        onPress={() =>
                          onSeek(segment.start_seconds, segment.end_seconds)
                        }
                      />
                    )}
                  <Text style={a.heading}>
                    {note.type === "photo" ? "画面情绪" : "片段情绪"}
                  </Text>
                  <EmotionRows
                    emotions={
                      segment.emotions || [
                        {
                          tag:
                            segment.primary_tag || segment.label || "无法判断",
                          confidence: segment.confidence,
                        },
                      ]
                    }
                  />
                </>
              )}
            </>
          )}
        </>
      )}
    </View>
  );
}
export const a = StyleSheet.create({
  card: {
    backgroundColor: C.surface,
    borderRadius: 20,
    padding: 17,
    gap: 15,
    marginVertical: 8,
  },
  title: { fontSize: 17, fontWeight: "600", color: C.dark },
  readingLead: { gap: 8 },
  need: {
    backgroundColor: C.primarySoft,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  readingStep: {
    backgroundColor: "white",
    borderRadius: 12,
    padding: 12,
    gap: 6,
  },
  heading: { fontSize: 15, fontWeight: "600", color: C.dark, lineHeight: 22 },
  body: { fontSize: 15, lineHeight: 26, color: C.text },
  small: { fontSize: 12, color: C.muted, lineHeight: 19 },
  between: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
  },
  inline: { flexDirection: "row", alignItems: "center", gap: 8 },
  wrap: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
  tag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 12,
  },
  tagText: { flexShrink: 1, fontSize: 12, color: C.text },
  dot: { height: 7, width: 7, borderRadius: 4 },
  track: {
    height: 7,
    backgroundColor: C.track,
    borderRadius: 4,
    overflow: "hidden",
  },
  fill: { height: 7, borderRadius: 4 },
  tabs: {
    flexDirection: "row",
    backgroundColor: C.track,
    borderRadius: 12,
    padding: 4,
  },
  tab: { flex: 1, alignItems: "center", paddingVertical: 11, borderRadius: 10 },
  activeTab: { backgroundColor: C.white, boxShadow: "0 2px 5px #41386A0D" },
  activeTabText: { color: C.primary, fontWeight: "600" },
  tabText: { fontSize: 14, color: C.muted },
  segment: {
    borderWidth: 1,
    borderColor: C.line,
    padding: 12,
    gap: 4,
    borderRadius: 12,
    backgroundColor: "white",
  },
  selectedSegment: {
    borderColor: C.selectedLine,
    backgroundColor: C.primarySoft,
  },
  evidence: {
    fontSize: 13,
    lineHeight: 24,
    color: C.text,
    backgroundColor: "white",
    padding: 13,
    borderRadius: 12,
  },
  clue: {
    gap: 7,
    borderBottomColor: C.line,
    borderBottomWidth: 1,
    paddingBottom: 14,
  },
});
