import { MOODS, mediaEmotionTags, noteMood } from "./domain.mjs";

export const STATUS_MESSAGES = {
  happy: "今天的心情，有一点发光",
  calm: "慢慢来，心里很安静",
  loved: "被小小的温柔包围着",
  tired: "电量有点低，想歇一会儿",
  sad: "今天有点阴天，想要一个抱抱",
  anxious: "心里有点乱，陪我待一会儿",
};
export function currentStatus(db, userId, now = Date.now()) {
  const user = db.users.find((u) => u.id === userId);
  if (!user) return null;
  const candidates = [];
  for (const n of db.notes) {
    if (n.authorId !== userId || n.draft || n.updateStatus === false) continue;
    const mood = noteMood(n);
    const label = mood ? MOODS[mood].label : mediaEmotionTags(n).join("、");
    if (!label) continue;
    candidates.push({
      mood,
      label,
      message: mood ? STATUS_MESSAGES[mood] : label,
      updatedAt: n.createdAt,
      source: mood ? "self" : "finnox",
    });
  }
  if (user.manualStatus?.source === "self" && Object.hasOwn(MOODS, user.manualStatus.mood))
    candidates.push({ ...user.manualStatus, label: MOODS[user.manualStatus.mood].label });
  const status = candidates.sort(
    (a, b) => new Date(b.updatedAt) - new Date(a.updatedAt),
  )[0];
  if (!status || now - new Date(status.updatedAt).getTime() >= 86400000)
    return null;
  return {
    ...status,
    expiresAt: new Date(
      new Date(status.updatedAt).getTime() + 86400000,
    ).toISOString(),
  };
}
export function sharedStatuses(db, viewerId, now = Date.now()) {
  const mySpaces = db.spaces.filter((s) => s.members.includes(viewerId));
  const ids = new Set([viewerId, ...mySpaces.flatMap((s) => s.members)]);
  return [...ids]
    .map((id) => {
      const user = db.users.find((u) => u.id === id);
      if (!user) return null;
      const own = id === viewerId;
      const common = mySpaces.filter((s) => s.members.includes(id));
      const allowed =
        own ||
        (user.statusSharingEnabled === true &&
          common.some((s) => (user.statusSpaceIds || []).includes(s.id)));
      const status = allowed ? currentStatus(db, id, now) : null;
      const hugs = (db.statusHugs || []).filter(
        (h) => h.receiverId === id && h.statusAt === status?.updatedAt,
      );
      return {
        userId: id,
        name: user.name,
        avatar: user.avatar,
        own,
        relationship: common[0]?.kind || "friends",
        shared: allowed,
        ...(status
          ? {
              status: {
                ...status,
                hugCount: hugs.length,
                hugged: hugs.some((h) => h.senderId === viewerId),
              },
            }
          : { status: null }),
      };
    })
    .filter(Boolean);
}
