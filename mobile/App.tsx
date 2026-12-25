import React, { useState, useEffect, useCallback, useRef } from "react";
import {
  View,
  Text,
  Pressable,
  ScrollView,
  RefreshControl,
  ActivityIndicator,
  Image,
  AppState,
  useWindowDimensions,
} from "react-native";
import {
  SafeAreaProvider,
  SafeAreaView,
  useSafeAreaInsets,
} from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import * as Linking from "expo-linking";
import { Slot, usePathname, useRouter } from "expo-router";
import { ScreenContext } from "./src/ScreenContext";
import {
  Heart,
  Settings,
  BookOpen,
  CalendarDays,
  PenLine,
  UserRound,
} from "lucide-react-native";
import { api, initialize, post } from "./src/api";
import {
  State,
  Note,
  FriendStatus,
  COLORS as C,
  dayKey,
  since,
  weekday,
} from "./src/types";
import { Button, Empty, Field, IconButton, Sheet, s as u } from "./src/ui";
import Composer from "./src/Composer";
import { StatusEditor, SettingsPanel, DetailPanel } from "./src/Panels";
import { InvitePanel, JoinPanel, FriendPanel } from "./src/SocialPanels";
import { s } from "./src/appStyles";
type Tab = "diary" | "calendar" | "me";
type Panel =
  | "compose"
  | "settings"
  | "status"
  | "invite"
  | "paste"
  | "notifications"
  | null;
const TITLES = { diary: "日常", calendar: "心情日历", me: "我的" };
function dateLabel(compact: boolean) {
  const date = dayKey();
  const [, month, day] = date.split("-").map(Number);
  return `${month}月${day}日  ${compact ? "周" : "星期"}${weekday(date)}`;
}
export default function App() {
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Main />
    </SafeAreaProvider>
  );
}
function Main() {
  const insets = useSafeAreaInsets();
  const { width, fontScale } = useWindowDimensions();
  const compact = width / fontScale < 355;
  const router = useRouter();
  const scroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const pathname = usePathname();
  const tab: Tab =
    pathname === "/calendar"
      ? "calendar"
      : pathname === "/me" || pathname === "/close"
        ? "me"
        : "diary";
  const [filter, setFilter] = useState("posts");
  const [data, setData] = useState<State | null>(null),
    [error, setError] = useState(""),
    [loading, setLoading] = useState(true),
    [refreshing, setRefreshing] = useState(false);
  const [panel, setPanel] = useState<Panel>(null),
    [friendId, setFriendId] = useState(""),
    [noteId, setNoteId] = useState(""),
    [noteAnalysisOpen, setNoteAnalysisOpen] = useState(false);
  const [joinToken, setJoinToken] = useState(""),
    [inviteText, setInviteText] = useState(""),
    [toast, setToast] = useState("");
  const refresh = useCallback(async () => {
    setData(await api<State>("/state"));
  }, []);
  async function connect() {
    setLoading(true);
    setError("");
    try {
      setData(await initialize());
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }
  useEffect(() => {
    let active = true;
    void initialize()
      .then((value) => {
        if (active) setData(value);
      })
      .catch((e) => {
        if (active) setError((e as Error).message);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, []);
  useEffect(() => {
    scroll.current?.scrollTo({ y: 0, animated: false });
  }, [pathname]);
  const connected = !!data;
  const analyzingLocally = process.env.EXPO_PUBLIC_PERSONAL === "1" &&
    data?.notes.some((note) => note.analysis?.status === "processing");
  useEffect(() => {
    if (!connected) return;
    let active = true,
      busy = false;
    const poll = async () => {
      if (busy || AppState.currentState !== "active") return;
      busy = true;
      try {
        const value = await api<State>("/state");
        if (active) setData(value);
      } catch {
      } finally {
        busy = false;
      }
    };
    const timer = setInterval(
        poll,
        process.env.EXPO_PUBLIC_PERSONAL === "1" ? (analyzingLocally ? 1500 : 60000) : 5000,
      ),
      sub = AppState.addEventListener("change", (v) => {
        if (v === "active") void poll();
      });
    return () => {
      active = false;
      clearInterval(timer);
      sub.remove();
    };
  }, [connected, analyzingLocally]);
  useEffect(() => {
    if (process.env.EXPO_PUBLIC_PERSONAL === "1") return;
    const receive = (url: string) => {
      const token = Linking.parse(url).queryParams?.token;
      if (typeof token === "string" && /^[a-f0-9]{48}$/.test(token))
        setJoinToken(token);
    };
    void Linking.getInitialURL().then((url) => {
      if (url) receive(url);
    });
    const sub = Linking.addEventListener("url", (e) => receive(e.url));
    return () => sub.remove();
  }, []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(""), 3500);
    return () => clearTimeout(timer);
  }, [toast]);
  async function pull() {
    setRefreshing(true);
    try {
      await refresh();
    } catch (e) {
      setToast((e as Error).message);
    } finally {
      setRefreshing(false);
    }
  }
  async function hug(friend: FriendStatus) {
    if (process.env.EXPO_PUBLIC_PERSONAL === "1") return;
    try {
      await post("/status/" + friend.userId + "/hug");
      await refresh();
      setToast(
        friend.status?.hugged ? "已收回抱抱" : "抱抱已送达，关心不用太多话。",
      );
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  async function react(note: Note, kind: string) {
    try {
      await post("/notes/" + note.id + "/react", { kind });
      await refresh();
    } catch (e) {
      setToast((e as Error).message);
    }
  }
  const close = () => setPanel(null);
  if (!data)
    return (
      <SafeAreaView style={s.loading}>
        <Image source={require("./assets/icon.png")} style={s.logo} />
        <Text style={s.welcome}>心晴</Text>
        <Text style={s.welcomeSub}>把没说出口的话，留给自己。</Text>
        {loading ? (
          <ActivityIndicator color={C.primary} style={{ marginTop: 35 }} />
        ) : (
          <>
            <Text style={[u.error, { margin: 25, textAlign: "center" }]}>
              {error}
            </Text>
            <Button title="重试" onPress={() => void connect()} />
            <Text style={[u.hint, { marginTop: 18 }]}>
              {process.env.EXPO_PUBLIC_PERSONAL === "1"
                ? "请勿卸载或清除应用数据，以免丢失日记。"
                : "请确认手机能连接到心晴服务。"}
            </Text>
          </>
        )}
      </SafeAreaView>
    );
  const friend = data.statuses.find((f) => f.userId === friendId),
    note = data.notes.find((n) => n.id === noteId);
  const props = {
    data,
    openNote: (n: Note, analysis = false) => {
      setNoteAnalysisOpen(analysis);
      setNoteId(n.id);
    },
    react: (n: Note, k: string) => void react(n, k),
    openFriend: (f: FriendStatus) => setFriendId(f.userId),
    hug: (f: FriendStatus) => void hug(f),
    openPanel: setPanel,
    filter,
    setFilter,
  };
  return (
    <ScreenContext.Provider value={props}>
      <SafeAreaView edges={["top"]} style={s.app}>
        <View style={s.header}>
          <View style={s.brandRow}>
            {tab === "diary" && (
              <Image
                source={require("./assets/icon.png")}
                style={s.smallLogo}
              />
            )}
            <Text
              accessibilityRole="header"
              style={[s.pageTitle, compact && { fontSize: 22 }]}
            >
              {TITLES[tab]}
            </Text>
          </View>
          {tab === "diary" ? (
            <Pressable
              accessibilityRole="button"
              accessibilityHint="打开心情日历"
              onPress={() => router.navigate("/calendar")}
              style={s.headerDate}
            >
              <CalendarDays size={16} color={C.primary} />
              <Text style={s.dateText}>{dateLabel(compact)}</Text>
            </Pressable>
          ) : (
            <View style={s.headerAction}>
              {tab === "me" ? (
                <IconButton
                  label="打开设置"
                  onPress={() => setPanel("settings")}
                >
                  <Settings size={21} color={C.primary} />
                </IconButton>
              ) : (
                <IconButton label="写日记" onPress={() => setPanel("compose")}>
                  <PenLine size={21} color={C.primary} />
                </IconButton>
              )}
            </View>
          )}
        </View>
        <ScrollView
          ref={scroll}
          style={{ flex: 1 }}
          contentContainerStyle={s.content}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={() => void pull()}
              tintColor={C.primary}
              colors={[C.primary]}
            />
          }
        >
          <Slot />
        </ScrollView>
        <View style={[s.nav, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {(
            [
              ["diary", "日记", "/", BookOpen],
              ["calendar", "心情", "/calendar", CalendarDays],
              ["me", "我的", "/me", UserRound],
            ] as const
          ).map(([key, label, path, Icon]) => (
            <Pressable
              key={key}
              accessibilityRole="tab"
              accessibilityLabel={label}
              accessibilityState={{
                selected: tab === key,
              }}
              onPress={() =>
                tab === key
                  ? scroll.current?.scrollTo({ y: 0 })
                  : router.navigate(path)
              }
              style={s.navItem}
            >
              <View style={[s.navIcon, tab === key && s.navActive]}>
                <Icon
                  size={23}
                  strokeWidth={tab === key ? 2.2 : 1.7}
                  color={tab === key ? C.primary : C.icon}
                />
              </View>
              <Text
                style={[
                  s.navText,
                  tab === key && { color: C.primary, fontWeight: "600" },
                ]}
              >
                {label}
              </Text>
            </Pressable>
          ))}
        </View>
        {!!toast && (
          <View
            pointerEvents="none"
            style={[s.toast, { bottom: insets.bottom + 88 }]}
          >
            <Text style={s.toastText}>{toast}</Text>
          </View>
        )}
        {panel === "compose" && (
          <Composer
            data={data}
            onClose={close}
            onSaved={async (message, draft) => {
              try {
                await refresh();
                setToast(message);
              } catch {
                setToast("日记已保存，列表暂未刷新，请稍后下拉更新。");
              }
              setFilter(draft ? "drafts" : "posts");
              router.navigate("/");
              scroll.current?.scrollTo({ y: 0, animated: false });
            }}
          />
        )}
        {panel === "settings" && (
          <SettingsPanel
            data={data}
            onClose={close}
            refresh={refresh}
            notify={setToast}
          />
        )}
        {panel === "status" && (
          <StatusEditor
            data={data}
            onClose={close}
            refresh={refresh}
            notify={setToast}
          />
        )}
        {process.env.EXPO_PUBLIC_PERSONAL !== "1" && panel === "invite" && (
          <InvitePanel
            spaces={data.spaces.filter((s) => s.ownerId === data.user.id)}
            onClose={close}
            notify={setToast}
          />
        )}
        {process.env.EXPO_PUBLIC_PERSONAL !== "1" && panel === "paste" && (
          <Sheet
            title="接受好友的邀请"
            subtitle="粘贴 Ta 发来的心晴邀请链接"
            onClose={close}
          >
            <Field
              label="邀请链接"
              value={inviteText}
              onChange={setInviteText}
              placeholder="xinqing://join?token=…"
            />
            <Button
              title="查看邀请"
              onPress={() => {
                const token = /[?&](?:token|invite)=([a-f0-9]{48})/.exec(
                  inviteText,
                )?.[1];
                if (token) {
                  close();
                  setJoinToken(token);
                } else setToast("请粘贴完整的心晴邀请链接。");
              }}
            />
          </Sheet>
        )}
        {process.env.EXPO_PUBLIC_PERSONAL !== "1" &&
          panel === "notifications" && (
            <Sheet
              title="收到的温柔"
              subtitle="有人正在悄悄关心你。"
              onClose={close}
            >
              {data.notifications.length ? (
                data.notifications.map((n) => (
                  <View key={n.id} style={s.notification}>
                    <View style={s.notificationHeart}>
                      <Heart size={22} color={C.warm} fill={C.warmSoft} />
                    </View>
                    <View>
                      <Text style={s.friendName}>
                        {n.name} 给你送来了一个抱抱
                      </Text>
                      <Text style={s.friendMessage}>{since(n.createdAt)}</Text>
                    </View>
                  </View>
                ))
              ) : (
                <Empty
                  title="温柔正在路上"
                  text="好友送出的抱抱，会出现在这里。"
                />
              )}
            </Sheet>
          )}
        {process.env.EXPO_PUBLIC_PERSONAL !== "1" && friend && (
          <FriendPanel
            key={friend.userId}
            friend={friend}
            data={data}
            onClose={() => setFriendId("")}
            onHug={() => hug(friend)}
            onReact={props.react}
            refresh={refresh}
            notify={setToast}
          />
        )}
        {note && (
          <DetailPanel
            key={`${note.id}:${noteAnalysisOpen}`}
            onOpenNote={props.openNote}
            note={note}
            initialAnalysisOpen={noteAnalysisOpen}
            data={data}
            onClose={() => setNoteId("")}
            refresh={refresh}
            notify={setToast}
          />
        )}
        {process.env.EXPO_PUBLIC_PERSONAL !== "1" && !!joinToken && (
          <JoinPanel
            token={joinToken}
            userName={data.user.name}
            onClose={() => setJoinToken("")}
            onJoined={async () => {
              await refresh();
              router.navigate("/me");
              setToast("已建立联系。分享范围仍由你决定。");
            }}
          />
        )}
      </SafeAreaView>
    </ScreenContext.Provider>
  );
}
