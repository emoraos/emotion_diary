import React, { useState } from "react";
import { View, Text, Pressable, StyleSheet } from "react-native";
import { buildReview, Count } from "../../shared/insights.mjs";
import { Note, dayKey, COLORS as C } from "./types";
import { Empty } from "./ui";
import { a, emotionColor } from "./Analysis";
export function Review({
  notes,
  onOpen,
}: {
  notes: Note[];
  onOpen: (n: Note) => void;
}) {
  const [length, setLength] = useState(7),
    [selected, setSelected] = useState<Count | null>(null);
  const review = buildReview(notes, dayKey(), length);
  return (
    <View style={{ gap: 16 }}>
      <View style={r.summary}>
        <Text style={a.title}>从记录里，慢慢认识自己</Text>
        <View style={r.periods}>
          {[7, 30].map((n) => (
            <Pressable
              key={n}
              accessibilityRole="tab"
              accessibilityLabel={`近${n}天回顾`}
              accessibilityState={{ selected: n === length }}
              style={[r.period, n === length && r.chosenPeriod]}
              onPress={() => {
                setLength(n);
                setSelected(null);
              }}
            >
              <Text style={[r.periodText, n === length && r.chosenText]}>
                近 {n} 天
              </Text>
            </Pressable>
          ))}
        </View>
        <Text style={a.small}>
          {review.startDate} — {review.endDate}
        </Text>
        <View style={r.stats}>
          {[
            [review.entries.length, "日记篇数"],
            [review.recordedDays, "记录天数"],
            [review.withEmotions, "含心情的日记"],
          ].map(([value, label]) => (
            <View key={label} style={r.stat}>
              <Text style={r.value}>{value}</Text>
              <Text style={a.small}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
      {!review.entries.length && (
        <Empty title="这段时间还没有日记" text="换个时间范围看看" />
      )}
      {(
        [
          ["出现过的感受", review.emotions],
          ["常见话题", review.topics],
          ["尝试过的事", review.actions],
        ] as [string, Count[]][]
      )
        .filter(([, rows]) => rows.length > 0)
        .map(([title, rows]) => (
          <View key={title} style={{ gap: 10 }}>
            <Text style={a.heading}>{title}</Text>
            {rows.slice(0, 8).map((row) => (
              <Pressable
                key={row.tag}
                accessibilityRole="button"
                accessibilityLabel={`查看${row.tag}的${row.count}篇记录`}
                onPress={() => setSelected(row)}
                style={a.segment}
              >
                <View style={a.between}>
                  <Text style={a.heading}>{row.tag}</Text>
                  <Text style={a.small}>{row.count} 篇 ›</Text>
                </View>
                <View style={a.track}>
                  <View
                    style={[
                      a.fill,
                      {
                        width: `${(row.count / Math.max(1, review.entries.length)) * 100}%`,
                        backgroundColor: emotionColor(row.tag),
                      },
                    ]}
                  />
                </View>
              </Pressable>
            ))}
          </View>
        ))}
      {selected && (
        <View style={a.card}>
          <Text style={a.heading}>「{selected.tag}」相关日记</Text>
          {review.entries
            .filter((n) => selected.noteIds.includes(n.id))
            .map((n) => (
              <Pressable
                key={n.id}
                accessibilityRole="button"
                accessibilityLabel={`回顾日记${n.title}`}
                onPress={() => onOpen(n)}
                style={a.segment}
              >
                <Text style={a.heading}>{n.title || "无题日记"}</Text>
                <Text style={a.small}>{n.date}</Text>
              </Pressable>
            ))}
        </View>
      )}
    </View>
  );
}

const r = StyleSheet.create({
  summary: { backgroundColor: C.white, padding: 18, gap: 12, borderRadius: 20 },
  periods: { flexDirection: "row", gap: 8 },
  period: {
    paddingVertical: 9,
    paddingHorizontal: 16,
    borderRadius: 20,
    backgroundColor: C.surface,
  },
  chosenPeriod: { backgroundColor: C.primary },
  periodText: { color: C.muted, fontSize: 13 },
  chosenText: { color: C.white, fontWeight: "600" },
  stats: {
    flexDirection: "row",
    borderTopColor: C.line,
    borderTopWidth: 1,
    paddingTop: 14,
  },
  stat: { flex: 1, alignItems: "center", gap: 4 },
  value: {
    color: C.primaryInk,
    fontWeight: "600",
    fontSize: 23,
    fontVariant: ["tabular-nums"],
  },
});
