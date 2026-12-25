import React, { useState } from "react";
import { View, Text, Pressable, Share } from "react-native";
import * as ExpoLinking from "expo-linking";
import * as Clipboard from "expo-clipboard";
import { Heart, Copy, Share2, Check, ChevronLeft } from "lucide-react-native";
import { Sheet, Button, Field, Face, Avatar, s as u } from "./ui";
import {
  State,
  Space,
  Note,
  COLORS as C,
  KINDS,
  FriendStatus,
  since,
} from "./types";
import { api, post } from "./api";
import { NoteCard } from "./Feed";
import { DetailPanel, s } from "./Panels";
export function FriendPanel({
  friend,
  data,
  onClose,
  onHug,
  onReact,
  refresh,
  notify,
}: {
  friend: FriendStatus;
  data: State;
  onClose: () => void;
  onHug: () => Promise<void>;
  onReact: (note: Note, kind: string) => void;
  refresh: () => Promise<void>;
  notify: (message: string) => void;
}) {
  const [selectedNoteId, setSelectedNoteId] = useState("");
  const [count, setCount] = useState(20);
  const notes = data.notes.filter(
    (note) =>
      !note.own &&
      !note.draft &&
      note.visibility !== "private" &&
      note.authorId === friend.userId,
  );
  const selectedNote = notes.find((note) => note.id === selectedNoteId);
  const status = friend.status;
  return (
    <Sheet
      title={
        selectedNote
          ? selectedNote.moodOnly
            ? "一份被分享的心情"
            : selectedNote.title
          : friend.name
      }
      subtitle={
        selectedNote
          ? `${friend.name} · ${since(selectedNote.createdAt)}`
          : `${KINDS[friend.relationship].label} · 彼此在乎的人`
      }
      contentKey={selectedNote?.id || friend.userId}
      onClose={onClose}
    >
      {selectedNote ? (
        <>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel={`返回${friend.name}的详情`}
            onPress={() => setSelectedNoteId("")}
            style={s.friendBack}
          >
            <ChevronLeft size={18} color={C.primary} />
            <Text style={s.friendBackText}>返回{friend.name}的详情</Text>
          </Pressable>
          <DetailPanel
            key={selectedNote.id}
            embedded
            note={selectedNote}
            data={data}
            onClose={() => setSelectedNoteId("")}
            onOpenNote={(note) => setSelectedNoteId(note.id)}
            refresh={refresh}
            notify={notify}
          />
        </>
      ) : (
        <>
          <View style={s.friendHero}>
            <Avatar name={friend.name} color={friend.avatar} size={68} />
            <Text style={s.friendName}>{friend.name}</Text>
            {status ? (
              <>
                {status.mood && <Face mood={status.mood} size={100} />}
                <Text style={s.statusMessage}>{status.message}</Text>
                <Text style={u.hint}>
                  {since(status.updatedAt)}更新 · 24 小时内有效
                </Text>
                <Button
                  title={status.hugged ? "已送出抱抱" : "给 Ta 一个抱抱"}
                  secondary
                  onPress={() => void onHug()}
                  icon={
                    <Heart
                      size={18}
                      color={C.warm}
                      fill={status.hugged ? C.warm : "transparent"}
                    />
                  }
                />
              </>
            ) : (
              <Text style={u.hint}>暂无共享心情</Text>
            )}
          </View>
          <Text style={s.friendNotesTitle}>分享给我的日常</Text>
          {notes.length ? (
            <>
              {notes.slice(0, count).map((note) => (
                <NoteCard
                  key={note.id}
                  note={note}
                  userId={data.user.id}
                  onOpen={() => setSelectedNoteId(note.id)}
                  onOpenAnalysis={() => setSelectedNoteId(note.id)}
                  onReact={(kind) => onReact(note, kind)}
                />
              ))}
              {notes.length > count && (
                <Button
                  title="看看更早的记录"
                  secondary
                  onPress={() => setCount((value) => value + 20)}
                />
              )}
            </>
          ) : (
            <Text style={s.friendNotesEmpty}>还没有收到 Ta 分享的日记。</Text>
          )}
        </>
      )}
    </Sheet>
  );
}
export function InvitePanel({
  spaces,
  onClose,
  notify,
}: {
  spaces: Space[];
  onClose: () => void;
  notify: (v: string) => void;
}) {
  const [space, setSpace] = useState(spaces[0]?.id || ""),
    [url, setUrl] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function create() {
    setBusy(true);
    try {
      const result = await post(`/spaces/${space}/invite`);
      const token = new URL(
        result.path,
        "https://xinqing.local",
      ).searchParams.get("invite");
      setUrl(
        ExpoLinking.createURL("join", { queryParams: { token: token || "" } }),
      );
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Sheet title="邀请在乎的人" onClose={onClose}>
      <View style={s.inviteHearts}>
        <Heart size={54} color={C.warm} fill={C.warmSoft} strokeWidth={1} />
        <Heart
          size={42}
          color={C.primary}
          fill={C.primarySoft}
          strokeWidth={1}
        />
      </View>
      <Text style={s.inviteTitle}>选择关系分组</Text>
      {spaces.map((group) => (
        <Pressable
          key={group.id}
          accessibilityRole="radio"
          accessibilityState={{ selected: group.id === space }}
          accessibilityLabel={group.name}
          onPress={() => {
            setSpace(group.id);
            setUrl("");
          }}
          style={[
            s.spaceChoice,
            group.id === space && {
              borderColor: C.selectedLine,
              backgroundColor: C.primarySoft,
            },
          ]}
        >
          <Text style={{ color: KINDS[group.kind].color, fontSize: 25 }}>
            {group.kind === "couple"
              ? "♡"
              : group.kind === "friends"
                ? "✿"
                : "⌂"}
          </Text>
          <View style={{ flex: 1 }}>
            <Text style={u.rowTitle}>{group.name}</Text>
            <Text style={u.rowSubtitle}>{KINDS[group.kind].label}</Text>
          </View>
          {group.id === space && <Check size={19} color={C.primary} />}
        </Pressable>
      ))}
      {url ? (
        <>
          <View style={s.linkBox}>
            <Text
              selectable
              style={{ fontSize: 12, color: C.primaryInk, lineHeight: 20 }}
            >
              {url}
            </Text>
          </View>
          <View style={{ flexDirection: "row", gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Button
                title="复制邀请"
                secondary
                onPress={async () => {
                  await Clipboard.setStringAsync(url);
                  notify("邀请已复制");
                }}
                icon={<Copy size={17} color={C.primary} />}
              />
            </View>
            <View style={{ flex: 1 }}>
              <Button
                title="分享给 Ta"
                onPress={() =>
                  void Share.share({
                    message: `一起在心晴记录日常，看见彼此的心情：\n${url}`,
                    url,
                  })
                }
                icon={<Share2 size={17} color="white" />}
              />
            </View>
          </View>
          <Text style={[u.hint, { marginTop: 14, textAlign: "center" }]}>
            7 天内有效，接受一次后失效。
          </Text>
        </>
      ) : (
        <Button
          title="生成邀请链接"
          loading={busy}
          onPress={() => void create()}
        />
      )}
      <Text style={[u.hint, { textAlign: "center", marginTop: 25 }]}>
        加入空间不会公开你的私密记录。
      </Text>
      {error && <Text style={u.error}>{error}</Text>}
    </Sheet>
  );
}
export function JoinPanel({
  token,
  userName,
  onClose,
  onJoined,
}: {
  token: string;
  userName: string;
  onClose: () => void;
  onJoined: () => Promise<void>;
}) {
  const [name, setName] = useState(userName),
    [error, setError] = useState(""),
    [busy, setBusy] = useState(false),
    [info, setInfo] = useState<{ name: string; owner: string } | null>(null);
  React.useEffect(() => {
    api(`/invites/${encodeURIComponent(token)}`)
      .then(setInfo)
      .catch((e) => setError(e.message));
  }, [token]);
  return (
    <Sheet
      title="一起感受每一天"
      subtitle={
        info ? `${info.owner} 邀请你加入「${info.name}」` : "正在读取邀请…"
      }
      onClose={onClose}
    >
      <View style={s.inviteHearts}>
        <Heart size={66} color={C.warm} fill={C.warmSoft} strokeWidth={1} />
      </View>
      <Field
        label="希望 Ta 怎么称呼你？"
        value={name}
        onChange={setName}
        maxLength={20}
      />
      <Text style={[u.hint, { marginBottom: 22 }]}>
        接受后可以看见对方主动分享的内容。你的心情状态仍由你决定是否共享。
      </Text>
      <Button
        title="接受邀请"
        disabled={!info || !name.trim()}
        loading={busy}
        onPress={async () => {
          setBusy(true);
          try {
            await post(`/invites/${encodeURIComponent(token)}/join`, { name });
            await onJoined();
            onClose();
          } catch (e) {
            setError((e as Error).message);
          } finally {
            setBusy(false);
          }
        }}
      />
      {error && <Text style={u.error}>{error}</Text>}
    </Sheet>
  );
}
