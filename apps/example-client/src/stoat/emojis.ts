import type { BaseChannel } from "@stoatx/client";
import { client } from "./client";

/**
 * Emojis for reactions. Reactions are keyed by a Unicode emoji or a custom emoji's ID; custom
 * emojis belong to a server and are images on the CDN.
 */

/** A custom emoji's ID is a ULID; anything else is a Unicode emoji. */
const CUSTOM_EMOJI = /^[0-9A-HJKMNP-TV-Z]{26}$/;

/** A small set of common emojis; enough for an example, not a full picker. */
const COMMON = ["👍", "👎", "😂", "❤️", "🎉", "😮", "😢", "😡", "🔥", "👀", "✅", "❌", "🙏", "💯", "🤔", "👏"];

export interface EmojiChoice {
  emoji: string;
  name: string;
  /** For custom emojis; `null` for Unicode ones. */
  imageUrl: string | null;
}

/**
 * The image of a custom emoji, from the CDN's `emojis` route (a small preview), or `null` for
 * Unicode emojis.
 */
export function emojiImageUrl(emoji: string): string | null {
  if (!CUSTOM_EMOJI.test(emoji)) return null;
  return `${client.rest.cdnURL || "https://cdn.stoatusercontent.com"}/emojis/${emoji}`;
}

export function emojiName(emoji: string): string {
  if (!CUSTOM_EMOJI.test(emoji)) return emoji;
  // Custom emojis are cached per server on connect.
  let name = client.emojis.cache.get(emoji)?.name;
  for (const server of client.servers.cache.values()) name ??= server.emojis.cache.get(emoji)?.name;
  return `:${name ?? "emoji"}:`;
}

/** What the picker offers in a channel: the common emojis, then its server's custom emojis. */
export function getEmojiChoices(channel: BaseChannel, allowed: string[] | null): EmojiChoice[] {
  const serverId = (channel as { serverId?: string }).serverId;
  const custom = serverId ? [...(client.servers.cache.get(serverId)?.emojis.cache.values() ?? [])] : [];
  const choices: EmojiChoice[] = [
    ...COMMON.map((emoji) => ({ emoji, name: emoji, imageUrl: null })),
    ...custom.map((emoji) => ({ emoji: emoji.id, name: `:${emoji.name}:`, imageUrl: emojiImageUrl(emoji.id) })),
  ];
  // The message only allows some reactions: offer those, including ones not in the lists above.
  if (allowed) {
    return allowed.map(
      (emoji) =>
        choices.find((c) => c.emoji === emoji) ?? { emoji, name: emojiName(emoji), imageUrl: emojiImageUrl(emoji) },
    );
  }
  return choices;
}
