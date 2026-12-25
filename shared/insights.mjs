// These summaries describe recorded material, never unrecorded time or a diagnosis.
export const UNKNOWN_TAG = /^(无法判断|证据不足|不确定|未知|待感受|unknown)$/i;
export const MOOD_LABELS = {
  happy: "开心",
  calm: "平静",
  loved: "被爱",
  tired: "疲惫",
  sad: "低落",
  anxious: "焦虑",
};
const unit = (value) =>
  typeof value === "number" &&
  Number.isFinite(value) &&
  value >= 0 &&
  value <= 1
    ? value
    : null;
function uniqueTags(values) {
  return [
    ...new Set(
      (Array.isArray(values) ? values : [])
        .filter((v) => typeof v === "string")
        .map((v) => v.trim())
        .filter(Boolean),
    ),
  ];
}
export function cleanTags(values) {
  return uniqueTags(values).filter((v) => !UNKNOWN_TAG.test(v));
}
export function customList(analysis, key) {
  const value = analysis?.custom?.[key];
  return cleanTags(typeof value === "string" ? [value] : value).slice(0, 5);
}
// A reading of one entry: keep returned observations and their provenance;
// do not turn co-occurrence into causes, needs into advice, or keywords into insight.
export function entryReading(note) {
  const analysis = note.analysis;
  const empty = {
    summary: "",
    events: [],
    needs: [],
    actions: [],
    question: "",
    timeline: [],
  };
  if (!note.own || analysis?.status !== "completed") return empty;
  if (analysis.source !== "finnox") return empty;
  return {
    summary:
      typeof analysis.summary === "string" ? analysis.summary.trim() : "",
    events: customList(analysis, "mentioned_events"),
    needs: customList(analysis, "expressed_needs"),
    actions: customList(analysis, "attempted_actions"),
    question: customList(analysis, "reflection_question")[0] || "",
    timeline: (analysis.segments || []).map((segment, index) => {
      const explanation =
        typeof segment.explanation === "string" ? segment.explanation : "";
      const transcript =
        explanation.match(/(?:^|\n)\s*文本[：:]\s*([^\n]+)/)?.[1]?.trim() || "";
      const text = /^(未提供该模态|未提供|无|证据不足|无法判断)[。.]?$/.test(
        transcript,
      )
        ? ""
        : transcript;
      const quoted = [
        ...text.matchAll(/[“‘「『"]([^”’」』"\n]+)[”’」』"]/g),
      ].map((m) => m[1]);
      const verbatim =
        quoted.find((q) => note.body?.includes(q)) ||
        (text && note.body?.includes(text) ? text : "");
      const start = segment.start_seconds,
        end = segment.end_seconds;
      const timed =
        Number.isFinite(start) &&
        Number.isFinite(end) &&
        start >= 0 &&
        end > start;
      return {
        index,
        tag:
          cleanTags([segment.primary_tag || segment.label])[0] || "暂无法判断",
        start: timed ? start : null,
        end: timed ? end : null,
        excerpt: verbatim || text,
        excerptSource: verbatim
          ? "日记原文"
          : text
            ? "模型转述 · 可回看核对"
            : "",
      };
    }),
  };
}
export function hasCompletedAnalysis(note) {
  return note.analysis?.source === "finnox" && note.analysis.status === "completed";
}
export function aggregateEmotions(analysis) {
  const totals = new Map();
  for (const segment of analysis?.segments || []) {
    const span = Number(segment.end_seconds) - Number(segment.start_seconds);
    const duration = Number.isFinite(span) && span > 0 ? span : 1;
    const primary = segment.primary_tag || segment.label;
    const emotions = [...(segment.emotions || [])];
    if (primary && !emotions.some((item) => item.tag === primary))
      emotions.unshift({ tag: primary, confidence: segment.confidence });
    const seen = new Set();
    for (const item of emotions) {
      if (typeof item.tag !== "string") continue;
      const tag = item.tag.trim();
      if (!tag || UNKNOWN_TAG.test(tag) || seen.has(tag)) continue;
      seen.add(tag);
      const row = totals.get(tag) || {
        tag,
        intensitySum: 0,
        intensityWeight: 0,
        confidenceSum: 0,
        confidenceWeight: 0,
        duration: 0,
      };
      row.duration += duration;
      for (const key of ["intensity", "confidence"]) {
        const value = unit(item[key]);
        if (value !== null) {
          row[key + "Sum"] += value * duration;
          row[key + "Weight"] += duration;
        }
      }
      totals.set(tag, row);
    }
  }
  return [...totals.values()]
    .map((row) => ({
      tag: row.tag,
      duration: row.duration,
      intensity: row.intensityWeight
        ? row.intensitySum / row.intensityWeight
        : null,
      confidence: row.confidenceWeight
        ? row.confidenceSum / row.confidenceWeight
        : null,
    }));
}
export function noteEmotions(note) {
  const self = uniqueTags(note.selfReport?.tags);
  if (self.length)
    return self.map((tag) => ({
      tag,
      source: "self",
      intensity: null,
      confidence: null,
    }));
  if (note.manualMood && MOOD_LABELS[note.mood])
    return [
      {
        tag: MOOD_LABELS[note.mood],
        source: "self",
        intensity: null,
        confidence: null,
      },
    ];
  if (!hasCompletedAnalysis(note)) return [];
  return aggregateEmotions(note.analysis).map((e) => ({ ...e, source: "finnox" }));
}
export function calendarEmotions(notes) {
  const days = new Map();
  for (const note of notes.filter((n) => n.own && !n.draft)) {
    const day = days.get(note.date) || {
      date: note.date,
      noteIds: [],
      tags: [],
    };
    day.noteIds.push(note.id);
    day.tags = uniqueTags([
      ...day.tags,
      ...noteEmotions(note).map((e) => e.tag),
    ]);
    days.set(note.date, day);
  }
  return days;
}
export function searchNotes(notes, query) {
  const words = query.trim().toLocaleLowerCase().split(/\s+/).filter(Boolean);
  return notes
    .filter((n) => n.own)
    .filter((n) => {
      const text = [
        n.title,
        n.body,
        n.date,
        n.selfReport?.reflection,
        n.selfReport?.supportPreference,
        ...noteEmotions(n).map((e) => e.tag),
        ...aggregateEmotions(n.analysis).map((e) => e.tag),
        n.analysis?.summary,
        n.analysis?.speaker_intent?.label,
        ...(n.analysis?.segments || []).map((s) => s.explanation),
        ...Object.values(n.analysis?.custom || {}).flat(),
      ]
        .filter((v) => typeof v === "string")
        .join(" ")
        .toLocaleLowerCase();
      return words.every((w) => text.includes(w));
    });
}
export function relatedNotes(note, notes) {
  const tags = new Set([
    ...noteEmotions(note).map((e) => e.tag),
    ...customList(note.analysis, "topics"),
  ]);
  return notes
    .filter((n) => n.own && !n.draft && !n.demo && n.id !== note.id)
    .map((n) => ({
      note: n,
      matches: cleanTags([
        ...noteEmotions(n).map((e) => e.tag),
        ...customList(n.analysis, "topics"),
      ]).filter((t) => tags.has(t)),
    }))
    .filter((x) => x.matches.length)
    .sort(
      (a, b) =>
        b.matches.length - a.matches.length ||
        b.note.createdAt.localeCompare(a.note.createdAt),
    )
    .slice(0, 3);
}
export function buildReview(notes, endDate, length = 7) {
  const date = new Date(endDate + "T12:00:00Z");
  date.setUTCDate(date.getUTCDate() - length + 1);
  const startDate = date.toISOString().slice(0, 10);
  const entries = notes.filter(
    (n) =>
      n.own && !n.draft && !n.demo && n.date >= startDate && n.date <= endDate,
  );
  const counts = (key) => {
    const map = new Map();
    for (const n of entries) {
      const values =
        key === "emotions"
          ? noteEmotions(n).map((e) => e.tag)
          : hasCompletedAnalysis(n)
            ? customList(n.analysis, key)
            : [];
      for (const tag of uniqueTags(values)) {
        const ids = map.get(tag) || [];
        ids.push(n.id);
        map.set(tag, ids);
      }
    }
    return [...map]
      .map(([tag, noteIds]) => ({ tag, count: noteIds.length, noteIds }))
      .sort((a, b) => b.count - a.count || a.tag.localeCompare(b.tag));
  };
  return {
    startDate,
    endDate,
    entries,
    recordedDays: new Set(entries.map((n) => n.date)).size,
    withEmotions: entries.filter((n) => noteEmotions(n).length).length,
    emotions: counts("emotions"),
    topics: counts("topics"),
    actions: counts("attempted_actions"),
  };
}
