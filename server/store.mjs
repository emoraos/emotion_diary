import fs from "node:fs";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { refreshDerivedEmotion } from "../shared/domain.mjs";

export function openStore(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const filename = path.join(directory, "store.json");
  const db = fs.existsSync(filename)
    ? JSON.parse(fs.readFileSync(filename, "utf8"))
    : { users: [], sessions: [], spaces: [], notes: [], invites: [] };
  const save = () => {
    fs.writeFileSync(`${filename}.tmp`, JSON.stringify(db), { mode: 0o600 });
    fs.renameSync(`${filename}.tmp`, filename);
  };
  db.statusHugs ||= [];
  // Repair derived caches without changing authored text, manual moods or raw API evidence.
  let changed = false;
  for (const note of db.notes) {
    if (!note.demo && refreshDerivedEmotion(note)) changed = true;
  }
  if (changed) save();
  return { db, save };
}
export function seedUser(db, name = "小满") {
  const id = randomUUID();
  const user = {
    id,
    name,
    avatar: "purple",
    analysisEnabled: false,
    statusSharingEnabled: false,
    statusSpaceIds: [],
    createdAt: new Date().toISOString(),
  };
  db.users.push(user);
  db.spaces.push(
    ...[
      ["couple", "我们的小宇宙"],
      ["friends", "闺蜜碎碎念"],
      ["family", "家有小晴天"],
    ].map(([kind, name]) => ({
      id: randomUUID(),
      name,
      kind,
      members: [id],
      ownerId: id,
    })),
  );
  return user;
}
