import React, { useRef, useState } from "react";
import {
  View,
  Text,
  Image,
  Keyboard,
  Pressable,
  StyleSheet,
  TextInput,
  useWindowDimensions,
} from "react-native";
import {
  Heart,
  Plus,
  Sparkles,
  ChevronRight,
  ChevronLeft,
  UserPlus,
  Feather,
  Search,
  CircleX,
  Bookmark,
  FileText,
  MailOpen,
  LockKeyhole,
  BookOpen,
  Bell,
} from "lucide-react-native";
import { LinearGradient } from "expo-linear-gradient";
import { State, Note, FriendStatus, KINDS, COLORS as C, dayKey } from "./types";
import { Avatar, Button, Empty, IconButton } from "./ui";
import { MyStatus, NoteCard } from "./Feed";
import { s } from "./appStyles";
import { calendarEmotions, searchNotes } from "../../shared/insights.mjs";
import { emotionColor, EmotionTags, a } from "./Analysis";
import { Review } from "./Review";
export type ScreenProps = {
  filter: string;
  setFilter: (value: string) => void;
  data: State;
  openNote: (n: Note, analysis?: boolean) => void;
  react: (n: Note, k: string) => void;
  openFriend: (f: FriendStatus) => void;
  hug: (f: FriendStatus) => void;
  openPanel: (
    p: "invite" | "compose" | "status" | "settings" | "paste" | "notifications",
  ) => void;
};
function Notes({
  notes,
  props,
  personal = true,
}: {
  notes: Note[];
  props: ScreenProps;
  personal?: boolean;
}) {
  const [count, setCount] = useState(20);
  return notes.length ? (
    <>
      {notes.slice(0, count).map((n) => (
        <NoteCard
          key={n.id}
          personal={personal}
          note={n}
          userId={props.data.user.id}
          onOpen={() => props.openNote(n)}
          onOpenAnalysis={() => props.openNote(n, true)}
          onReact={(k) => props.react(n, k)}
        />
      ))}
      {notes.length > count && (
        <Button
          title="看看更早的记录"
          secondary
          onPress={() => setCount((v) => v + 20)}
        />
      )}
    </>
  ) : (
    <Empty
      title="这里，留给真实的你"
      text="不必整理好心情才开始写。一句话、一段声音，都可以。"
    />
  );
}
export function DiaryScreen(props: ScreenProps) {
  const { data, openPanel, filter, setFilter } = props;
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 365;
  const [query, setQuery] = useState("");
  // Leave text and selection under native control while filtering the list.
  const searchInput = useRef<React.ComponentRef<typeof TextInput>>(null);
  function clearSearch() {
    searchInput.current?.clear();
    setQuery("");
  }
  const own = data.notes.filter((n) => n.own);
  const notes = searchNotes(own, query).filter((n) =>
    filter === "drafts"
      ? n.draft
      : !n.draft && (filter !== "bookmarks" || n.bookmarked),
  );
  const [focused, setFocused] = useState(false);
  const searching = focused || !!query;
  const EmptyIcon = query.trim()
    ? Search
    : filter === "drafts"
      ? FileText
      : filter === "bookmarks"
        ? Bookmark
        : BookOpen;
  return (
    <>
      {!searching && (
        <View style={d.writingCard}>
          <Image
            accessible={false}
            source={require("../assets/diary-dusk.jpg")}
            style={d.art}
            resizeMode="cover"
          />
          <LinearGradient
            colors={["#F0EBFFC9", "#F0EBFF88", "#F0EBFF00"]}
            locations={[0, 0.34, 0.62]}
            start={{ x: 0, y: 0 }}
            end={{ x: 1, y: 0 }}
            style={StyleSheet.absoluteFill}
          />
          <View style={[d.writingPrompt, compact && d.compactPrompt]}>
            <Text style={[d.heroTitle, compact && d.compactTitle]}>
              今天，想留下{"\n"}什么瞬间？
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="写日记"
              onPress={() => openPanel("compose")}
              style={({ pressed }) => [
                d.writeButton,
                pressed && { opacity: 0.8 },
              ]}
            >
              <Feather size={18} color={C.white} />
              <Text style={d.writeText}>写一篇日记</Text>
            </Pressable>
            <View style={d.privateTag}>
              <LockKeyhole size={12} color={C.primaryInk} />
              <Text style={d.privateText}>默认仅自己可见</Text>
            </View>
          </View>
        </View>
      )}
      <View style={[d.searchBox, focused && { borderColor: C.selectedLine }]}>
        <Search size={19} color={focused ? C.primary : C.icon} />
        <TextInput
          accessibilityLabel="搜索我的日记"
          ref={searchInput}
          autoCorrect={false}
          autoCapitalize="none"
          onChangeText={setQuery}
          onFocus={() => setFocused(true)}
          onBlur={() => setFocused(false)}
          placeholder="搜索日记、感受或话题"
          placeholderTextColor={C.placeholder}
          selectionColor={C.primary}
          style={d.searchInput}
          returnKeyType="search"
        />
        {!!query && (
          <IconButton label="清空搜索" onPress={clearSearch}>
            <CircleX size={18} color={C.icon} />
          </IconButton>
        )}
        {focused && (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="取消搜索"
            onPress={() => {
              clearSearch();
              Keyboard.dismiss();
            }}
            style={d.cancel}
          >
            <Text style={s.todayLink}>取消</Text>
          </Pressable>
        )}
      </View>
      <View style={d.filters}>
        {[
          ["posts", "日记", "全部日记"],
          ["drafts", "草稿箱", "草稿箱"],
          ["bookmarks", "收藏", "收藏"],
        ].map(([value, label, title]) => (
          <Pressable
            key={value}
            accessibilityRole="button"
            accessibilityLabel={label + "筛选"}
            accessibilityState={{ selected: filter === value }}
            onPress={() => setFilter(value)}
            style={d.filter}
          >
            <Text style={[d.filterText, filter === value && d.activeText]}>
              {title}
            </Text>
            {filter === value && <View style={d.underline} />}
          </Pressable>
        ))}
        <Text style={d.count}>{notes.length} 篇</Text>
      </View>
      {notes.length ? (
        <Notes key={filter + query} notes={notes} props={props} />
      ) : (
        <View style={d.empty}>
          <View style={d.emptyIcon}>
            <EmptyIcon size={30} color={C.primary} strokeWidth={1.6} />
          </View>
          <Text style={d.emptyTitle}>
            {query.trim()
              ? "还没有找到这段回忆"
              : filter === "drafts"
                ? "还没有未写完的话"
                : filter === "bookmarks"
                  ? "把想重读的瞬间收在这里"
                  : "你的第一篇，可以只有一句话"}
          </Text>
          <Text style={d.emptyText}>
            {query.trim()
              ? "换个关键词试试"
              : filter === "drafts"
                ? "写到一半也没关系，草稿会替你留住。"
                : filter === "bookmarks"
                  ? "点击日记上的收藏标记，就能随时回来看看。"
                  : "一段声音、一张照片，也能记下今天。"}
          </Text>
        </View>
      )}
    </>
  );
}
export function CalendarScreen(props: ScreenProps) {
  const today = dayKey();
  const [date, setDate] = useState(today),
    [view, setView] = useState("calendar");
  const notes = props.data.notes.filter((n) => n.own && !n.draft),
    byDay = calendarEmotions(notes);
  const month = date.slice(0, 7);
  const [year, m] = month.split("-").map(Number),
    start = (new Date(year, m - 1, 1).getDay() + 6) % 7,
    days = new Date(year, m, 0).getDate();
  function move(delta: number) {
    const d = new Date(year, m - 1 + delta, 1);
    const next =
      d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0");
    setDate(today.startsWith(next) ? today : next + "-01");
  }
  return (
    <>
      <MyStatus data={props.data} onPress={() => props.openPanel("status")} />
      <View style={[a.tabs, { marginVertical: 15 }]}>
        {[
          ["calendar", "情绪日历"],
          ["review", "我的回顾"],
        ].map(([key, label]) => (
          <Pressable
            key={key}
            accessibilityRole="tab"
            accessibilityLabel={label}
            accessibilityState={{ selected: key === view }}
            onPress={() => setView(key)}
            style={[a.tab, key === view && a.activeTab]}
          >
            <Text style={[a.tabText, key === view && a.activeTabText]}>
              {label}
            </Text>
          </Pressable>
        ))}
      </View>
      {view === "review" ? (
        <Review notes={props.data.notes} onOpen={props.openNote} />
      ) : (
        <>
          <View style={s.stats} accessibilityLabel="累计记录">
            {[
              [notes.length, "篇日记"],
              [new Set(notes.map((n) => n.date)).size, "天记录"],
              [notes.filter((n) => n.bookmarked).length, "篇收藏"],
            ].map(([count, label], i) => (
              <View key={label} style={[s.stat, i > 0 && s.statDivider]}>
                <Text style={s.statValue}>{count}</Text>
                <Text style={s.statLabel}>{label}</Text>
              </View>
            ))}
          </View>
          <View style={s.calendar}>
            <View style={s.monthHeader}>
              <IconButton label="上个月" onPress={() => move(-1)}>
                <ChevronLeft size={21} color={C.primary} />
              </IconButton>
              <Text style={s.monthTitle}>
                {year} 年 {m} 月
              </Text>
              <IconButton label="下个月" onPress={() => move(1)}>
                <ChevronRight size={21} color={C.primary} />
              </IconButton>
            </View>
            <View style={s.calendarGrid}>
              {["一", "二", "三", "四", "五", "六", "日"].map((d) => (
                <Text key={d} style={s.weekday}>
                  {d}
                </Text>
              ))}
              {Array.from({ length: start + days }, (_, i) => {
                const d = i - start + 1;
                if (d < 1) return <View key={i} style={s.day} />;
                const key = month + "-" + String(d).padStart(2, "0");
                const day = byDay.get(key);
                const selected = date === key;
                return (
                  <Pressable
                    key={i}
                    accessibilityRole="button"
                    accessibilityLabel={`${m}月${d}日，${day ? day.noteIds.length + "篇，" + (day.tags.join("、") || "尚未记录感受") : "没有记录"}`}
                    accessibilityState={{ selected }}
                    onPress={() => setDate(key)}
                    style={[s.day, selected && s.selectedDay]}
                  >
                    <View
                      style={[
                        s.dateCircle,
                        (day || selected) && {
                          backgroundColor: selected ? C.primary : C.primarySoft,
                          borderRadius: 15,
                        },
                      ]}
                    >
                      <Text
                        style={[
                          s.dayNumber,
                          key === today && s.today,
                          selected && { color: C.white, fontWeight: "700" },
                        ]}
                      >
                        {d}
                      </Text>
                    </View>
                    <View style={s.calendarDots}>
                      {day?.tags
                        .slice(0, 3)
                        .map((tag) => (
                          <View
                            key={tag}
                            style={[
                              s.calendarDot,
                              { backgroundColor: emotionColor(tag) },
                            ]}
                          />
                        ))}
                      {(day?.tags.length || 0) > 3 && (
                        <Text style={{ fontSize: 9, color: C.muted }}>+</Text>
                      )}
                    </View>
                  </Pressable>
                );
              })}
            </View>
            <View style={s.calendarInsight}>
              <Sparkles size={16} color={C.primary} />
              <Text style={s.insightText}>
                本月已记录{" "}
                {
                  Array.from(byDay.keys()).filter((key) =>
                    key.startsWith(month),
                  ).length
                }{" "}
                天
              </Text>
              {date !== today && (
                <Pressable
                  accessibilityRole="button"
                  hitSlop={10}
                  onPress={() => setDate(today)}
                >
                  <Text style={s.todayLink}>回到今天</Text>
                </Pressable>
              )}
            </View>
          </View>
          <View style={s.sectionRow}>
            <Text style={s.sectionTitle}>
              {m} 月 {Number(date.slice(8))} 日的小记
            </Text>
            <IconButton
              label="记录今天"
              onPress={() => props.openPanel("compose")}
            >
              <Plus size={22} color={C.primary} />
            </IconButton>
          </View>
          {!!byDay.get(date)?.tags.length && (
            <View style={{ marginBottom: 16 }}>
              <EmotionTags tags={byDay.get(date)?.tags || []} />
            </View>
          )}
          <Notes
            key={date}
            notes={notes
              .filter((n) => n.date === date)
              .sort((x, y) => x.createdAt.localeCompare(y.createdAt))}
            props={props}
          />
        </>
      )}
    </>
  );
}
function RelationshipsSection(props: ScreenProps) {
  const { data, openPanel, openFriend } = props;
  const friends = data.statuses.filter((f) => !f.own);
  const groups = data.spaces.filter((space) => space.members.length > 1);
  return (
    <View>
      <View style={[s.sectionRow, { marginTop: 0, marginBottom: 0 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.sectionTitle}>亲密关系</Text>
        </View>
        <IconButton
          label="查看抱抱消息"
          onPress={() => openPanel("notifications")}
        >
          <View>
            <Bell size={22} color={C.primary} />
            {data.notifications.length > 0 && <View style={s.badge} />}
          </View>
        </IconButton>
      </View>
      <View style={s.friendActions}>
        <View style={{ flex: 1 }}>
          <Button
            title="邀请好友"
            onPress={() => openPanel("invite")}
            icon={<UserPlus size={17} color="white" />}
          />
        </View>
        <View style={{ flex: 1 }}>
          <Button
            title="接受邀请"
            icon={<MailOpen size={17} color={C.primary} />}
            secondary
            onPress={() => openPanel("paste")}
          />
        </View>
      </View>
      {!groups.length && (
        <View style={d.empty}>
          <View style={d.hearts}>
            <Heart
              size={54}
              color="#FFACBA"
              fill="#FFACBA"
              style={{ transform: [{ rotate: "-15deg" }] }}
            />
            <Heart
              size={42}
              color={C.white}
              fill={C.selectedLine}
              strokeWidth={1.4}
              style={{
                marginLeft: -17,
                marginTop: 18,
                transform: [{ rotate: "15deg" }],
              }}
            />
          </View>
          <Text style={d.emptyTitle}>还没有添加好友</Text>
          <Text style={d.emptyText}>
            添加好友后，可以互送抱抱。{"\n"}日记和心情都不会自动分享。
          </Text>
        </View>
      )}
      {groups.map((space) => (
        <View key={space.id} style={s.group}>
          <View style={s.groupHeader}>
            <View
              style={[
                s.groupIcon,
                { backgroundColor: KINDS[space.kind].color },
              ]}
            >
              <Heart size={17} color="white" />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={s.groupName}>{space.name}</Text>
              <Text style={s.groupMeta}>
                {KINDS[space.kind].label} · {space.members.length} 人
              </Text>
            </View>
          </View>
          {friends
            .filter((f) => space.members.includes(f.userId))
            .map((f) => (
              <Pressable
                key={f.userId}
                accessibilityRole="button"
                accessibilityLabel={`查看${f.name}的详情`}
                onPress={() => openFriend(f)}
                style={s.friendRow}
              >
                <Avatar name={f.name} color={f.avatar} size={43} />
                <View style={{ flex: 1 }}>
                  <Text style={s.friendName}>{f.name}</Text>
                </View>
                <ChevronRight size={17} color={C.icon} />
              </Pressable>
            ))}
        </View>
      ))}
    </View>
  );
}
export function MeScreen(props: ScreenProps) {
  const { data, openPanel } = props;
  return (
    <>
      <Pressable
        accessibilityLabel="编辑个人资料"
        accessibilityRole="button"
        onPress={() => openPanel("settings")}
      >
        <LinearGradient
          colors={[C.lavender, C.warmSoft, C.peach]}
          start={{ x: 0, y: 0 }}
          end={{ x: 1, y: 1 }}
          style={s.profile}
        >
          <View style={d.avatarFrame}>
            <Avatar name={data.user.name} color={data.user.avatar} size={66} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={s.profileName}>{data.user.name}</Text>
            <Text style={s.profileEdit}>编辑个人资料</Text>
          </View>
          <ChevronRight size={21} color={C.primaryInk} />
        </LinearGradient>
      </Pressable>
      {process.env.EXPO_PUBLIC_PERSONAL === "1" ? (
        <View
          style={{
            padding: 20,
            borderRadius: 20,
            gap: 10,
            backgroundColor: C.surface,
          }}
        >
          <LockKeyhole size={22} color={C.primary} />
          <Text style={{ fontSize: 17, fontWeight: "600", color: C.dark }}>
            个人体验版 · 本机日记
          </Text>
          <Text style={{ fontSize: 14, lineHeight: 23, color: C.muted }}>
            文字记录加密保存，附件保存在应用私有目录。卸载或清除数据后无法找回。
          </Text>
          <Text style={{ fontSize: 14, lineHeight: 23, color: C.muted }}>
            可以在设置中填写自己的 Finnox 密钥。每次上传媒体前都需要你确认。
          </Text>
          <Pressable
            accessibilityRole="button"
            onPress={() => openPanel("settings")}
            style={{ paddingVertical: 10 }}
          >
            <Text style={{ color: C.primary, fontWeight: "600" }}>
              {data.config.finnoxReady
                ? "管理 Finnox 密钥"
                : "设置 Finnox 密钥"}{" "}
              ›
            </Text>
          </Pressable>
        </View>
      ) : (
        <RelationshipsSection {...props} />
      )}
    </>
  );
}
const d = StyleSheet.create({
  avatarFrame: { padding: 4, backgroundColor: C.white, borderRadius: 40 },
  hearts: { flexDirection: "row", alignItems: "center", marginBottom: 5 },
  writingCard: {
    borderRadius: 24,
    overflow: "hidden",
    backgroundColor: C.lavender,
    marginBottom: 16,
  },
  art: { ...StyleSheet.absoluteFill, width: "100%", height: "100%" },
  writingPrompt: {
    minHeight: 200,
    justifyContent: "center",
    alignItems: "flex-start",
    paddingVertical: 20,
    paddingHorizontal: 22,
  },
  compactPrompt: { minHeight: 170, paddingVertical: 12, paddingHorizontal: 16 },
  compactTitle: { fontSize: 21, lineHeight: 28 },
  heroTitle: {
    fontSize: 24,
    lineHeight: 34,
    fontWeight: "700",
    color: C.dark,
    letterSpacing: 0.6,
  },
  writeButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 7,
    marginTop: 17,
    minHeight: 44,
    paddingHorizontal: 18,
    paddingVertical: 10,
    borderRadius: 24,
    backgroundColor: C.primary,
    boxShadow: "0 4px 10px #49377F25",
  },
  writeText: { color: C.white, fontSize: 15, fontWeight: "600" },
  privateTag: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    marginTop: 11,
    marginLeft: 9,
  },
  privateText: { fontSize: 11, color: C.primaryInk },
  searchBox: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.white,
    gap: 9,
    paddingLeft: 15,
    paddingRight: 6,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 16,
  },
  cancel: {
    minHeight: 44,
    minWidth: 44,
    justifyContent: "center",
    alignItems: "center",
  },
  searchInput: {
    flex: 1,
    minHeight: 46,
    paddingHorizontal: 0,
    paddingVertical: 9,
    fontSize: 15,
    color: C.dark,
  },
  filters: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    columnGap: 16,
    marginTop: 10,
    marginBottom: 12,
    paddingHorizontal: 3,
  },
  filter: { minHeight: 44, justifyContent: "center", alignItems: "center" },
  filterText: { color: C.muted, fontSize: 15, fontWeight: "500" },
  activeText: { color: C.primary, fontWeight: "700" },
  underline: {
    position: "absolute",
    bottom: 1,
    backgroundColor: C.primary,
    height: 3,
    width: 22,
    borderRadius: 2,
  },
  count: { fontSize: 12, color: C.muted, marginLeft: "auto" },
  empty: {
    alignItems: "center",
    paddingVertical: 33,
    paddingHorizontal: 16,
    gap: 12,
    borderRadius: 22,
    backgroundColor: C.white,
  },
  emptyIcon: {
    width: 62,
    height: 62,
    borderRadius: 23,
    backgroundColor: C.primarySoft,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
    transform: [{ rotate: "-7deg" }],
  },
  emptyTitle: {
    fontSize: 17,
    fontWeight: "600",
    color: C.dark,
    textAlign: "center",
  },
  emptyText: {
    fontSize: 14,
    lineHeight: 23,
    color: C.muted,
    textAlign: "center",
  },
});
