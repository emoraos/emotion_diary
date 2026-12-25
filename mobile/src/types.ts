export type Mood = "happy" | "calm" | "loved" | "tired" | "sad" | "anxious";
export type MediaType = "text" | "photo" | "audio" | "video";
export type Visibility = "private" | "mood" | "full";
export type Kind = "couple" | "friends" | "family";
export type User = {
  id: string;
  name: string;
  avatar: string;
  analysisEnabled: boolean;
  statusSharingEnabled: boolean;
  statusSpaceIds: string[];
};
export type Space = {
  id: string;
  name: string;
  kind: Kind;
  members: string[];
  ownerId: string;
};
export type Emotion = {
  tag: string;
  intensity?: number | null;
  confidence?: number | null;
};
export type Segment = {
  start_seconds: number;
  end_seconds: number;
  primary_tag?: string;
  label?: string;
  confidence?: number | null;
  emotions?: Emotion[];
  explanation?: string;
};
export type Analysis = {
  source: "self" | "local" | "finnox";
  status: string;
  summary?: string;
  error?: string;
  segments?: Segment[];
  points?: {
    time_seconds: number;
    primary_tag?: string;
    emotions?: Emotion[];
  }[];
  speaker_intent?: {
    label: string;
    confidence?: number | null;
    explanation?: string;
  } | null;
  custom?: Record<string, unknown>;
  raw?: Record<string, unknown>;
};
export type SelfReport = {
  tags: string[];
  reflection: string;
  supportPreference: "" | "listen" | "company" | "space" | "advice";
  updatedAt?: string;
};
export type Note = {
  id: string;
  authorId: string;
  authorName: string;
  authorAvatar: string;
  own: boolean;
  type: MediaType;
  title: string;
  body: string;
  mood: Mood | null;
  date: string;
  createdAt: string;
  visibility: Visibility;
  spaceId: string;
  draft: boolean;
  mediaUrl?: string | null;
  analysis?: Analysis | null;
  analysisError?: string;
  manualMood?: boolean;
  selfReport?: SelfReport | null;
  moodOnly?: boolean;
  emotionTags?: string[];
  reactions: string[];
  bookmarked: boolean;
};
export type FriendStatus = {
  userId: string;
  name: string;
  avatar: string;
  own: boolean;
  relationship: Kind;
  shared: boolean;
  status: {
    mood: Mood | null;
    message: string;
    source: string;
    updatedAt: string;
    expiresAt: string;
    label: string;
    hugCount: number;
    hugged: boolean;
  } | null;
};
export type State = {
  user: User;
  spaces: Space[];
  notes: Note[];
  statuses: FriendStatus[];
  notifications: { id: string; name: string; createdAt: string }[];
  config: { finnoxReady: boolean; shareOrigin: string };
};
export type Attachment = {
  uri: string;
  name: string;
  mimeType: string;
  size?: number;
  type: MediaType;
};
export const MOODS: Record<
  Mood,
  {
    label: string;
    color: string;
    soft: string;
    accent: string;
    face: string;
    message: string;
  }
> = {
  happy: {
    label: "开心",
    color: "#FFD071",
    soft: "#FFF3D9",
    accent: "#E49E31",
    face: "ᴗ",
    message: "今天的心情，有一点发光",
  },
  calm: {
    label: "平静",
    color: "#B6A7FC",
    soft: "#F0EBFF",
    accent: "#8A70E2",
    face: "‿",
    message: "慢慢来，心里很安静",
  },
  loved: {
    label: "被爱",
    color: "#FF9FB6",
    soft: "#FFEBF0",
    accent: "#E56487",
    face: "♡",
    message: "被小小的温柔包围着",
  },
  tired: {
    label: "疲惫",
    color: "#C6C4DA",
    soft: "#F0EFF6",
    accent: "#83809D",
    face: "–",
    message: "电量有点低，想歇一会儿",
  },
  sad: {
    label: "低落",
    color: "#96C6FF",
    soft: "#EAF3FF",
    accent: "#568CE3",
    face: "︵",
    message: "今天有点阴天，想要一个抱抱",
  },
  anxious: {
    label: "焦虑",
    color: "#FFA884",
    soft: "#FFECE3",
    accent: "#E37853",
    face: "﹏",
    message: "心里有点乱，陪我待一会儿",
  },
};
export const KINDS: Record<
  Kind,
  { label: string; name: string; color: string }
> = {
  couple: { label: "情侣", name: "我们的小宇宙", color: "#DA6788" },
  friends: { label: "闺蜜", name: "闺蜜碎碎念", color: "#6480CC" },
  family: { label: "家人", name: "家有小晴天", color: "#896AD2" },
};
export { COLORS } from "./theme";
export function dayKey(date = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Shanghai",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}
export function weekday(date: string) {
  return "日一二三四五六"[new Date(date).getUTCDay()];
}
export function since(value: string) {
  const minutes = Math.max(
    0,
    Math.floor((Date.now() - new Date(value).getTime()) / 60000),
  );
  return minutes < 1
    ? "刚刚"
    : minutes < 60
      ? `${minutes} 分钟前`
      : minutes < 1440
        ? `${Math.floor(minutes / 60)} 小时前`
        : new Date(value).toLocaleDateString("zh-CN", {
            month: "long",
            day: "numeric",
          });
}
