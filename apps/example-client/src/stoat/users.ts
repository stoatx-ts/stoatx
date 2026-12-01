import type { User } from "@stoatx/client";
import { client } from "./client";
import type { ClientEventName } from "./watch";

/**
 * Read helpers for showing users: names, avatars, presence, and the friend lists.
 *
 * See https://stoatx-ts.github.io/stoatx/guide/user-accounts#friends-and-blocking
 */

/** Events that change the friend lists, or how a user is shown (name, avatar, presence). */
export const USER_EVENTS: ClientEventName[] = ["userRelationship", "userUpdate"];

export type Presence = "online" | "idle" | "focus" | "busy" | "offline";

/** Everything the UI needs to show a user, as plain values. */
export interface UserView {
  id: string;
  name: string;
  /** `username#discriminator`, which is also what friend requests are sent to. */
  tag: string;
  avatarUrl: string;
  presence: Presence;
  /** The custom status text, if they set one. */
  statusText: string | null;
  relationship: User["relationship"];
  bot: boolean;
}

/** How a user appears to others. Invisible users show as offline, like in the official client. */
export function getPresence(user: User): Presence {
  if (!user.online) return "offline";
  switch (user.status?.presence) {
    case "Idle":
      return "idle";
    case "Focus":
      return "focus";
    case "Busy":
      return "busy";
    case "Invisible":
      return "offline";
    default:
      return "online";
  }
}

export function describeUser(user: User): UserView {
  return {
    id: user.id,
    name: user.displayName ?? user.username,
    tag: user.tag,
    avatarUrl: user.displayAvatarURL,
    presence: getPresence(user),
    statusText: user.status?.text ?? null,
    relationship: user.relationship,
    bot: !!user.bot,
  };
}

const byName = (a: UserView, b: UserView) => a.name.localeCompare(b.name);

/** The friend lists, each sorted by name. They're loaded on connect and kept up to date by the client. */
export function getFriendLists() {
  const friends = [...client.users.friends.values()].map(describeUser).sort(byName);
  return {
    online: friends.filter((friend) => friend.presence !== "offline"),
    all: friends,
    incoming: [...client.users.incomingFriendRequests.values()].map(describeUser).sort(byName),
    outgoing: [...client.users.outgoingFriendRequests.values()].map(describeUser).sort(byName),
    blocked: [...client.users.blocked.values()].map(describeUser).sort(byName),
  };
}

/** Opens (or reopens) a DM with a user, and returns its channel ID. */
export async function openDM(userId: string): Promise<string> {
  const dm = await client.users.createDM(userId);
  return dm.id;
}
