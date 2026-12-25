import type { FriendStatus, Note, User } from "../mobile/src/types";
export function sharedStatuses(
  db: { users: User[]; notes: Note[]; spaces: never[] },
  viewerId: string,
): FriendStatus[];
