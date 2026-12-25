import { cleanTags, hasCompletedAnalysis } from "./insights.mjs";
export const MOODS = {
  happy: { label: "开心", color: "#f2c46c", soft: "#fff5dd", value: 5 },
  calm: { label: "平静", color: "#9185d4", soft: "#eeebff", value: 4 },
  loved: { label: "被爱", color: "#e4a0ad", soft: "#fbecef", value: 5 },
  tired: { label: "疲惫", color: "#b0a0ca", soft: "#f0ebf6", value: 3 },
  sad: { label: "低落", color: "#8daacb", soft: "#eaf0f8", value: 2 },
  anxious: { label: "焦虑", color: "#dfac83", soft: "#fff0e4", value: 2 },
};
export function dateKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
// Only an explicit choice can set a picker value.
export function noteMood(note) {
  return note.manualMood && Object.hasOwn(MOODS, note.mood) ? note.mood : null;
}

// Share only the returned tags, never a private reflection or analysis summary.
export function mediaEmotionTags(note) {
  if (note.manualMood || !hasCompletedAnalysis(note)) return [];
  const tags = (note.analysis.segments || []).flatMap((segment) => {
    const primary = segment.primary_tag || segment.label;
    return primary ? [primary] : (segment.emotions || []).map((item) => item.tag);
  });
  return cleanTags(tags);
}

export function refreshDerivedEmotion(note) {
  let changed = false;
  if (Object.hasOwn(note, "analysisSubject")) {
    delete note.analysisSubject;
    changed = true;
  }
  if (note.analysis?.custom && Object.hasOwn(note.analysis.custom, "personal_emotion_evidence")) {
    const custom = { ...note.analysis.custom };
    delete custom.personal_emotion_evidence;
    note.analysis.custom = custom;
    changed = true;
  }
  // Older builds derived point timestamps from segments. Preserve only returned points.
  if (note.analysis?.raw && !Array.isArray(note.analysis.raw.points) && note.analysis.points?.length) {
    note.analysis.points = [];
    changed = true;
  }
  if (note.analysis && note.analysis.source !== "finnox") {
    note.analysis = null;
    changed = true;
  }
  if (note.analysis) {
    for (const key of ["mood", "label"]) {
      if (Object.hasOwn(note.analysis, key)) {
        delete note.analysis[key];
        changed = true;
      }
    }
  }
  const mood = noteMood(note);
  if (note.mood !== mood) {
    note.mood = mood;
    changed = true;
  }
  return changed;
}
export function normalizeFinnox(result) {
  if (
    !result ||
    typeof result.summary !== "string" ||
    !Array.isArray(result.segments) ||
    !result.segments.length
  )
    throw new Error("Finnox 返回的结果不完整，请重试查询。");
  result = JSON.parse(JSON.stringify(result));
  const custom = { ...result.custom };
  delete custom.personal_emotion_evidence;
  return {
    source: "finnox",
    status: "completed",
    summary: result.summary,
    segments: result.segments,
    points: Array.isArray(result.points) ? result.points : [],
    speaker_intent: result.speaker_intent || null,
    raw: JSON.parse(JSON.stringify(result)),
    custom,
    completedAt: new Date().toISOString(),
  };
}
export function visibleNote(note, viewer, spaces, users) {
  const own = note.authorId === viewer;
  const analysis = note.analysis?.source === "finnox" ? note.analysis : null;
  const shared = spaces.some(
    (s) => s.id === note.spaceId && s.members.includes(viewer),
  );
  if (!own && (!shared || note.visibility === "private" || note.draft))
    return null;
  const author = users.find((u) => u.id === note.authorId);
  const base = {
    id: note.id,
    authorId: note.authorId,
    authorName: author?.name || "好友",
    authorAvatar: author?.avatar || "purple",
    own,
    type: note.type,
    date: note.date,
    createdAt: note.createdAt,
    visibility: note.visibility,
    spaceId: note.spaceId,
    mood: noteMood(note),
    ...(!own && !note.manualMood ? { emotionTags: mediaEmotionTags(note) } : {}),
    draft: !!note.draft,
    reactions: note.reactions || [],
    bookmarked: (note.bookmarks || []).includes(viewer),
  };
  // A mood-only share must not leak the title, transcript, file, summaries or inference evidence.
  if (!own && note.visibility === "mood")
    return {
      ...base,
      moodOnly: true,
      title: "分享了此刻的心情",
      body: "",
      analysis: analysis
        ? { source: analysis.source, status: analysis.status }
        : null,
    };
  return {
    ...base,
    title: note.title,
    body: note.body,
    mediaUrl: note.mediaPath ? `/api/media/${note.id}` : null,
    mediaMime: note.mediaMime,
    analysis: own
      ? analysis
      : analysis
        ? { source: analysis.source, status: analysis.status }
        : null,
    ...(own
      ? {
          manualMood: !!note.manualMood,
          selfReport: note.selfReport || null,
        }
      : {}),
  };
}
