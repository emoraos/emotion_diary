import React from "react";
import { View, Text, Pressable, Image, StyleSheet } from "react-native";
import {
  Heart,
  MoreHorizontal,
  LockKeyhole,
  Sparkles,
  Users,
  Bookmark,
  ChevronRight,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { Avatar, Face, MoodPill, IconButton } from "./ui";
import {
  Note,
  FriendStatus,
  State,
  MOODS,
  COLORS as C,
  since,
  weekday,
} from "./types";
import { mediaSource } from "./api";
import { AudioPlayer, VideoPlayer } from "./Media";
import { EmotionTags, NoteEmotionTags } from "./Analysis";
export function MyStatus({
  data,
  onPress,
}: {
  data: State;
  onPress: () => void;
}) {
  const mine = data.statuses.find((f) => f.own),
    mood = mine?.status?.mood;
  const pending = data.notes.some(
    (n) => n.own && ["queued", "processing"].includes(n.analysis?.status || ""),
  );
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel="更新我的心情状态"
      onPress={onPress}
    >
      <LinearGradient
        colors={[C.lavender, "#F3E7FF", C.peach]}
        start={{ x: 0, y: 0 }}
        end={{ x: 1, y: 1 }}
        style={s.myStatus}
      >
        <View style={{ flex: 1 }}>
          <View style={s.metaRow}>
            {data.user.statusSharingEnabled ? (
              <Users size={13} color={C.primaryInk} />
            ) : (
              <LockKeyhole size={13} color={C.primaryInk} />
            )}
            <Text style={s.myLabel}>
              此刻的我 ·{" "}
              {data.user.statusSharingEnabled ? "与好友共享中" : "仅自己可见"}
            </Text>
          </View>
          <Text style={s.myTitle}>
            {mine?.status?.message || "你现在感觉怎么样？"}
          </Text>
          <View style={s.myBottom}>
            <View style={s.myButton}>
              <Text style={s.myButtonText}>更新心情</Text>
              <ChevronRight size={14} color={C.primary} />
            </View>
            {(pending || mine?.status) && (
              <Text style={s.myTime}>
                {pending
                  ? "分析中…"
                  : mine?.status && since(mine.status.updatedAt) + "更新"}
              </Text>
            )}
          </View>
        </View>
        <View style={s.myFace}>
          {mood ? (
            <Face mood={mood} size={72} />
          ) : (
            <Sparkles color={C.primary} size={60} />
          )}
          <Text style={s.faceSpark}>✦</Text>
        </View>
      </LinearGradient>
    </Pressable>
  );
}
export function FriendStory({
  friend,
  onPress,
}: {
  friend: FriendStatus;
  onPress: () => void;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={`${friend.name}的心情`}
      onPress={onPress}
      style={s.story}
    >
      <View
        style={[
          s.storyRing,
          {
            borderColor: friend.status?.mood
              ? MOODS[friend.status.mood].color
              : C.line,
          },
        ]}
      >
        <Avatar name={friend.name} color={friend.avatar} size={49} />
        {friend.status?.mood && (
          <View style={s.storyMood}>
            <Face mood={friend.status.mood} size={22} />
          </View>
        )}
      </View>
      <Text style={s.storyName}>{friend.name}</Text>
      <Text style={s.storyEmotion} numberOfLines={2}>
        {friend.status?.label || "未更新"}
      </Text>
    </Pressable>
  );
}
export function StatusCard({
  friend,
  onHug,
  onOpen,
}: {
  friend: FriendStatus;
  onHug: () => void;
  onOpen: () => void;
}) {
  const status = friend.status;
  return (
    <View style={s.statusCard}>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`查看${friend.name}的心情`}
        onPress={onOpen}
        style={s.friendTop}
      >
        <Avatar name={friend.name} color={friend.avatar} size={40} />
        <View style={{ flex: 1 }}>
          <Text style={s.author}>{friend.name}</Text>
          <Text style={s.meta}>
            {status
              ? `${since(status.updatedAt)} · 分享了心情`
              : "给彼此一点安静的空间"}
          </Text>
        </View>
        {status && <MoodPill mood={status.mood} />}
      </Pressable>
      {status ? (
        <View
          style={[
            s.statusBody,
            { backgroundColor: status.mood ? MOODS[status.mood].soft : C.primarySoft },
          ]}
        >
          {status.mood ? (
            <Face mood={status.mood} size={63} />
          ) : (
            <Sparkles color={C.primary} size={36} />
          )}
          <View style={{ flex: 1 }}>
            <Text style={s.statusMessage}>{status.message}</Text>
            <Text style={s.statusPrivacy}>仅分享心情</Text>
          </View>
        </View>
      ) : (
        <Text style={s.noStatus}>Ta 暂时没有共享新的心情。</Text>
      )}
      <View style={s.statusFooter}>
        <View style={s.source}>
          <Sparkles size={13} color={C.icon} />
          <Text style={s.sourceText}>
            {status?.source === "finnox"
              ? "AI 分析"
              : "本人设置"}
          </Text>
        </View>
        {status && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`给${friend.name}一个抱抱`}
            onPress={onHug}
            style={[s.hug, status.hugged && { backgroundColor: C.warmSoft }]}
          >
            <Heart
              size={15}
              color={C.warm}
              fill={status.hugged ? C.warm : "transparent"}
            />
            <Text style={s.hugText}>
              {status.hugged ? "抱抱已送达" : "抱抱"}
              {status.hugCount ? ` ${status.hugCount}` : ""}
            </Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}
const clock = new Intl.DateTimeFormat("zh-CN", {
  timeZone: "Asia/Shanghai",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});
export function NoteCard({
  personal = false,
  note,
  userId,
  onOpen,
  onOpenAnalysis,
  onReact,
}: {
  personal?: boolean;
  note: Note;
  userId: string;
  onOpen: () => void;
  onOpenAnalysis: () => void;
  onReact: (kind: string) => void;
}) {
  return (
    <View style={s.card}>
      <View style={s.friendTop}>
        {!personal && (
          <Avatar name={note.authorName} color={note.authorAvatar} size={43} />
        )}
        {personal && (
          <View style={s.dateStamp}>
            <Text style={s.day}>{Number(note.date.slice(8))}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <View style={s.metaRow}>
            <Text style={s.author}>
              {personal
                ? `${note.date.slice(0, 4)} 年 ${Number(note.date.slice(5, 7))} 月 · 周${weekday(note.date)}`
                : note.own
                  ? "我"
                  : note.authorName}
            </Text>
          </View>
          <View style={[s.metaRow, { marginTop: 5 }]}>
            <Text style={s.meta}>
              {personal
                ? clock.format(new Date(note.createdAt))
                : since(note.createdAt)}
            </Text>
            <View style={s.metaDivider} />
            {note.visibility === "private" ? (
              <LockKeyhole size={12} color={C.icon} />
            ) : (
              <Users size={12} color={C.icon} />
            )}
            <Text style={s.meta}>
              {note.draft
                ? "草稿"
                : note.visibility === "private"
                  ? "仅自己可见"
                  : note.visibility === "mood"
                    ? "只共享心情"
                    : "已分享日记"}
            </Text>
          </View>
        </View>
        {(!note.own || note.moodOnly) && <MoodPill mood={note.mood} />}
        <IconButton label={`查看${note.title}`} onPress={onOpen}>
          <MoreHorizontal size={20} color={C.icon} />
        </IconButton>
      </View>
      {note.moodOnly ? (
        <Pressable onPress={onOpen} style={s.moodOnly}>
          {note.mood && <Face mood={note.mood} size={65} />}
          <Text style={s.statusMessage}>
            {note.mood ? MOODS[note.mood].message : note.emotionTags?.join("、") || "每一种感受都值得被看见"}
          </Text>
        </Pressable>
      ) : (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`打开日记${note.title}`}
            onPress={onOpen}
          >
            {note.title && (
              <Text numberOfLines={2} style={s.noteTitle}>
                {note.title}
              </Text>
            )}
            {!!note.body && (
              <Text numberOfLines={3} style={s.body}>
                {note.body.replace(/\n{2,}/g, "\n")}
              </Text>
            )}
          </Pressable>
          {note.mediaUrl &&
            (note.type === "photo" ? (
              <Pressable
                accessibilityRole="button"
                accessibilityLabel={`查看照片${note.title}`}
                onPress={onOpen}
              >
                <Image source={mediaSource(note.mediaUrl)} style={s.photo} />
              </Pressable>
            ) : note.type === "audio" ? (
              <AudioPlayer source={mediaSource(note.mediaUrl)} />
            ) : (
              <VideoPlayer source={mediaSource(note.mediaUrl)} />
            ))}
          {note.own && <NoteEmotionTags note={note} />}
          {!!note.emotionTags?.length && <EmotionTags tags={note.emotionTags} />}
        </>
      )}
      <View style={s.cardFooter}>
        {note.own && note.analysis?.source === "finnox" && !note.moodOnly ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`查看日记${note.title}的情绪分析`}
            onPress={onOpenAnalysis}
            style={s.analysisLink}
          >
            <Sparkles size={14} color={C.primary} />
            <Text style={s.analysisLinkText}>
              查看情绪分析
            </Text>
            <ChevronRight size={14} color={C.primary} />
          </Pressable>
        ) : (
          <View style={{ flex: 1 }} />
        )}
        {!personal && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`回应${note.title}`}
            onPress={() => onReact("hug")}
            style={s.footerAction}
          >
            <Heart
              size={19}
              color={note.reactions.includes(userId) ? C.warm : C.icon}
              fill={note.reactions.includes(userId) ? C.warm : "transparent"}
            />
            {note.reactions.length > 0 && (
              <Text style={s.hugText}>{note.reactions.length}</Text>
            )}
          </Pressable>
        )}
        <Pressable
          accessibilityRole="button"
          accessibilityState={{ selected: note.bookmarked }}
          accessibilityLabel={`收藏${note.title}`}
          onPress={() => onReact("bookmark")}
          style={s.footerAction}
        >
          <Bookmark
            size={20}
            color={note.bookmarked ? C.primary : C.icon}
            fill={note.bookmarked ? C.primary : "transparent"}
          />
        </Pressable>
      </View>
    </View>
  );
}
const s = StyleSheet.create({
  myStatus: {
    borderRadius: 22,
    paddingVertical: 18,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    overflow: "hidden",
  },
  myLabel: { fontSize: 12, color: C.primaryInk },
  myTitle: {
    fontSize: 19,
    lineHeight: 27,
    fontWeight: "600",
    color: C.dark,
    marginTop: 9,
  },
  myBottom: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 12,
    flexWrap: "wrap",
  },
  myTime: { fontSize: 11, color: C.text },
  myButton: {
    flexDirection: "row",
    alignItems: "center",
    paddingLeft: 12,
    paddingRight: 8,
    paddingVertical: 7,
    backgroundColor: "#FFFFFFCA",
    borderRadius: 16,
    gap: 3,
  },
  myButtonText: { fontSize: 12, fontWeight: "600", color: C.primary },
  myFace: { transform: [{ rotate: "8deg" }] },
  faceSpark: {
    position: "absolute",
    fontSize: 25,
    color: C.gold,
    right: -6,
    top: -14,
  },
  story: { alignItems: "center", marginRight: 20, width: 62 },
  storyRing: {
    padding: 4,
    borderWidth: 1.5,
    borderRadius: 33,
    position: "relative",
  },
  storyMood: {
    position: "absolute",
    right: -3,
    bottom: -2,
    borderWidth: 2,
    borderColor: C.bg,
    borderRadius: 15,
  },
  storyName: { fontSize: 12, color: C.text, marginTop: 9 },
  storyEmotion: { fontSize: 10, color: C.muted, marginTop: 4 },
  friendTop: { flexDirection: "row", alignItems: "center", gap: 10 },
  dateStamp: {
    backgroundColor: C.primarySoft,
    minWidth: 46,
    minHeight: 46,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 15,
  },
  day: {
    fontSize: 24,
    color: C.primary,
    fontWeight: "700",
    fontVariant: ["tabular-nums"],
  },
  author: { fontSize: 14, fontWeight: "600", color: C.dark, flexShrink: 1 },
  meta: { fontSize: 12, color: C.muted },
  metaRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    flexWrap: "wrap",
  },
  metaDivider: {
    width: 3,
    height: 3,
    borderRadius: 2,
    backgroundColor: C.outline,
    marginHorizontal: 2,
  },
  card: {
    padding: 18,
    paddingBottom: 0,
    backgroundColor: C.white,
    borderRadius: 22,
    marginBottom: 16,
    boxShadow: "0 3px 14px #42307509",
  },
  noteTitle: {
    fontSize: 18,
    lineHeight: 26,
    fontWeight: "600",
    color: C.dark,
    marginTop: 15,
  },
  body: { fontSize: 15, lineHeight: 25, color: C.text, marginTop: 7 },
  photo: {
    width: "100%",
    height: 212,
    borderRadius: 13,
    marginTop: 15,
    backgroundColor: C.track,
  },
  analysisLink: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    minHeight: 44,
  },
  analysisLinkText: { fontSize: 13, fontWeight: "500", color: C.primary },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingVertical: 5,
    marginTop: 15,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  footerAction: {
    paddingHorizontal: 10,
    minHeight: 44,
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
  },
  statusCard: {
    backgroundColor: "white",
    padding: 18,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 20,
    marginBottom: 17,
  },
  statusBody: {
    flexDirection: "row",
    alignItems: "center",
    gap: 15,
    padding: 20,
    borderRadius: 16,
    marginTop: 17,
  },
  statusMessage: {
    fontSize: 16,
    lineHeight: 25,
    color: C.text,
    fontWeight: "500",
  },
  statusPrivacy: {
    fontSize: 10,
    lineHeight: 18,
    color: C.muted,
    marginTop: 7,
  },
  statusFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 16,
    gap: 10,
  },
  source: { flexDirection: "row", alignItems: "center", gap: 5, flex: 1 },
  sourceText: { fontSize: 10, color: C.muted, flex: 1 },
  hug: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingVertical: 8,
    paddingHorizontal: 10,
    borderRadius: 18,
    backgroundColor: C.warmSoft,
  },
  hugText: { fontSize: 12, color: C.warm },
  noStatus: { fontSize: 14, color: C.muted, marginTop: 20, lineHeight: 23 },
  moodOnly: { alignItems: "center", gap: 17, paddingVertical: 24 },
});
