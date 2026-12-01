import type { BaseChannel, Server } from "@stoatx/client";
import { client } from "./client";

/**
 * Mutes, from the official client's `notifications` synced setting, and the unread state the UI
 * shows with them applied. The rules follow the official client:
 *
 * - A muted channel shows no unread marker, and its mentions don't count anywhere.
 * - A muted server hides its unread marker, but its mention badge still shows.
 * - Channels the user can't view never count: they can't be read, so they'd stay unread forever.
 *
 * The stored value looks like
 * `{ server: { id: "all" | "mention" | "none" }, channel: {…}, server_mutes: { id: { until? } }, channel_mutes: {…} }`.
 * The levels ("all", "mention", "none") are about notifications, not unread markers; older
 * versions stored a mute as the level `"muted"`.
 */
export const NOTIFICATIONS_KEY = "notifications";

interface NotificationSettings {
  server?: Record<string, unknown>;
  channel?: Record<string, unknown>;
  server_mutes?: Record<string, { until?: number } | null | undefined>;
  channel_mutes?: Record<string, { until?: number } | null | undefined>;
}

function settings(): NotificationSettings {
  const value = client.settings.getJSON<NotificationSettings>(NOTIFICATIONS_KEY);
  return value && typeof value === "object" ? value : {};
}

/** A mute without `until` lasts until it's undone; otherwise it ends at that time (epoch ms). */
function isActiveMute(mute: { until?: number } | null | undefined): boolean {
  return !!mute && (!mute.until || mute.until > Date.now());
}

export function isServerMuted(serverId: string): boolean {
  const { server_mutes, server } = settings();
  return isActiveMute(server_mutes?.[serverId]) || server?.[serverId] === "muted";
}

/** Whether the channel itself is muted. A muted server doesn't mute its channels. */
export function isChannelMuted(channelId: string): boolean {
  const { channel_mutes, channel } = settings();
  return isActiveMute(channel_mutes?.[channelId]) || channel?.[channelId] === "muted";
}

/** Whether the logged-in user can see the channel. */
export function canView(channel: BaseChannel): boolean {
  return channel.permissions.has("ViewChannel");
}

/** Unread, unless muted or out of sight. */
export function channelUnread(channel: BaseChannel): boolean {
  return canView(channel) && !isChannelMuted(channel.id) && channel.unread;
}

/** Unread mentions, unless the channel is muted or out of sight. */
export function channelMentions(channel: BaseChannel): number {
  return canView(channel) && !isChannelMuted(channel.id) ? channel.mentionCount : 0;
}

function serverChannels(server: Server): BaseChannel[] {
  return server.channelIds.flatMap((id) => client.channels.cache.get(id) ?? []);
}

/** The server's unread marker: hidden while the server is muted. */
export function serverUnread(server: Server): boolean {
  return !isServerMuted(server.id) && serverChannels(server).some(channelUnread);
}

/** The server's mention badge: still shown while the server is muted, like in the official client. */
export function serverMentions(server: Server): number {
  return serverChannels(server).reduce((total, channel) => total + channelMentions(channel), 0);
}
