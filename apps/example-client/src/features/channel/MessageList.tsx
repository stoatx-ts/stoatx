import { useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { Alert, Box, Button, Center, Group, Loader, Modal, Stack, Text } from "@mantine/core";
import { useDocumentVisibility } from "@mantine/hooks";
import { IconAlertCircle, IconArrowDown } from "@tabler/icons-react";
import { Virtuoso, type VirtuosoHandle } from "react-virtuoso";
import type { BaseChannel, Message } from "@stoatx/client";
import { DayDivider } from "../../components/DayDivider";
import { MessageItem } from "../../components/MessageItem";
import { MessageToolbar } from "../../components/MessageToolbar";
import { client } from "../../stoat/client";
import { loadLatest, loadOlder, useHistory } from "../../stoat/history";
import { PERMISSION_EVENTS } from "../../stoat/channels";
import { getEmojiChoices } from "../../stoat/emojis";
import {
  getAllowedReactions,
  getMessageActions,
  getSortedMessages,
  MESSAGE_EVENTS,
  toggleReaction,
  toMessageView,
  type MessageView,
} from "../../stoat/messages";
import { useAckWhileViewing } from "../../stoat/useAckWhileViewing";
import { useClientVersion } from "../../stoat/useClientVersion";
import { UserPopover } from "../profile/UserPopover";
import { useUserAction } from "../profile/useUserAction";
import { MessageEditor } from "./MessageEditor";

/** The message being replied to, as the composer shows it. */
export interface ReplyTarget {
  id: string;
  authorName: string;
}

/**
 * Virtuoso keeps the scroll position when items are added at the top if the index of the first
 * item goes down by the number added. Start high, so it never goes below zero.
 */
const START_INDEX = 1_000_000;

/** Messages from the same author within this time are grouped under one name and avatar. */
const GROUP_WITHIN_MS = 7 * 60 * 1000;

interface ListContext {
  loadingOlder: boolean;
  /** Shown above the first message once the start of the channel is reached. */
  start: ReactNode | null;
}

/** Height of the header while there may be older messages: room for the spinner. */
const HEADER_HEIGHT = 48;

/**
 * Above the first message: a spinner while older messages load, or the start of the channel.
 * It keeps the same height whether or not it's loading: a header that changes size shifts every
 * message under it.
 */
function ListHeader({ context }: { context?: ListContext }) {
  if (context?.start) return <Box py="xl">{context.start}</Box>;
  return <Center h={HEADER_HEIGHT}>{context?.loadingOlder && <Loader size="sm" />}</Center>;
}

function isSameDay(a: Date, b: Date): boolean {
  return a.toDateString() === b.toDateString();
}

function isFollowUp(message: MessageView, previous: MessageView | undefined): boolean {
  return (
    !!previous &&
    !message.system &&
    !previous.system &&
    !message.reply &&
    message.authorId === previous.authorId &&
    message.authorName === previous.authorName &&
    message.createdAt.getTime() - previous.createdAt.getTime() < GROUP_WITHIN_MS &&
    isSameDay(message.createdAt, previous.createdAt)
  );
}

/**
 * A channel's messages: loads the latest page on open and older pages when scrolling up, follows
 * new messages while at the bottom, and marks the channel read while its end is on screen.
 */
interface MessageListProps {
  channel: BaseChannel;
  /** Shown above the first message once the start of the channel is reached. */
  start: ReactNode;
  onReply: (target: ReplyTarget) => void;
}

export function MessageList({ channel, start, onReply }: MessageListProps) {
  const history = useHistory(channel.id);
  // The actions offered depend on the user's permissions, which can change while the list is open.
  useClientVersion([...PERMISSION_EVENTS, "channelUpdate", "serverUpdate"]);
  const { run } = useUserAction();
  const [editingId, setEditingId] = useState<string | null>(null);
  const [confirmDelete, setConfirmDelete] = useState<Message | null>(null);
  // Re-render when messages arrive, change or go away. Pages loaded by fetchMany() don't emit
  // events, so `history` (which changes when a page arrives) is a dependency below too.
  const version = useClientVersion(MESSAGE_EVENTS);
  const virtuoso = useRef<VirtuosoHandle>(null);
  const [atBottom, setAtBottom] = useState(true);
  const visible = useDocumentVisibility() === "visible";

  // Load on open, and again after a reconnect resets the history (status back to "idle").
  useEffect(() => {
    if (history.status === "idle") void loadLatest(channel);
  }, [channel, history.status]);

  const messages = useMemo(
    () => getSortedMessages(channel).map(toMessageView),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [channel, version, history],
  );

  // Count the messages loaded above the first one shown, to keep Virtuoso's indexes stable.
  const anchor = useRef<string | null>(null);
  if (anchor.current === null && messages[0]) anchor.current = messages[0].id;
  const olderCount = anchor.current ? messages.filter((m) => m.id < anchor.current!).length : 0;
  const firstItemIndex = START_INDEX - olderCount;

  // When the newest message changes to one of the user's own, scroll to it even if they're
  // reading older messages. Read (and cleared) in followOutput.
  const newestId = useRef<string | undefined>(undefined);
  const jumpToOwn = useRef(false);
  const newest = messages.at(-1);
  if (newest && newest.id !== newestId.current) {
    if (newestId.current !== undefined && newest.authorId === client.user?.id) jumpToOwn.current = true;
    newestId.current = newest.id;
  }

  // Right after the messages load, rows are still settling into their real heights (fonts,
  // avatars, the composer sizing itself), so the first jump to the end can stop short of it.
  // Until the user scrolls themselves, keep snapping to the last message whenever the list's
  // height changes.
  const settling = useRef(true);
  const stopSettling = () => {
    settling.current = false;
  };
  useEffect(() => {
    if (history.status !== "loaded") return;
    settling.current = true;
    const timer = setTimeout(stopSettling, 2000);
    return () => clearTimeout(timer);
  }, [history.status]);

  useAckWhileViewing(channel, history.status === "loaded" && atBottom && visible);

  // The emoji picker's choices, shared by every message without its own restrictions.
  const emojiChoices = useMemo(() => getEmojiChoices(channel, null), [channel]);

  function remove(message: Message) {
    void run(`delete:${message.id}`, "Couldn't delete the message", () => message.delete());
  }

  /** The hover toolbar for a message, with only the actions the user may take. */
  function toolbarFor(view: MessageView, message: Message) {
    const can = getMessageActions(message);
    if (!can.react && !can.reply && !can.edit && !can.delete && !can.pin) return undefined;
    const allowed = getAllowedReactions(message);
    return (
      <MessageToolbar
        pinned={view.pinned}
        emojiChoices={can.react ? (allowed ? getEmojiChoices(channel, allowed) : emojiChoices) : undefined}
        onReact={(emoji) => void run(`react:${view.id}`, "Couldn't react", () => toggleReaction(message, emoji))}
        onReply={can.reply ? () => onReply({ id: view.id, authorName: view.authorName }) : undefined}
        onEdit={can.edit ? () => setEditingId(view.id) : undefined}
        onTogglePin={
          can.pin
            ? () =>
                void run(`pin:${view.id}`, view.pinned ? "Couldn't unpin" : "Couldn't pin", () =>
                  view.pinned ? message.unpin() : message.pin(),
                )
            : undefined
        }
        onDelete={can.delete ? (skipConfirm) => (skipConfirm ? remove(message) : setConfirmDelete(message)) : undefined}
      />
    );
  }

  if (history.status === "error") {
    return (
      <Center style={{ flex: 1 }} p="md">
        <Alert color="red" icon={<IconAlertCircle />} title="Couldn't load messages">
          {history.error}
          <Button mt="sm" size="xs" variant="light" onClick={() => void loadLatest(channel)}>
            Try again
          </Button>
        </Alert>
      </Center>
    );
  }

  if (history.status !== "loaded") {
    return (
      <Center style={{ flex: 1 }}>
        <Loader />
      </Center>
    );
  }

  return (
    <Box
      pos="relative"
      style={{ flex: 1, minHeight: 0, display: "flex", flexDirection: "column" }}
      // Any scrolling by the user ends the settling above.
      onWheel={stopSettling}
      onTouchMove={stopSettling}
      onKeyDown={stopSettling}
      onPointerDown={stopSettling}
    >
      <Virtuoso<MessageView, ListContext>
        ref={virtuoso}
        style={{ flex: 1 }}
        data={messages}
        context={{ loadingOlder: history.loadingOlder, start: history.hasMoreOlder ? null : start }}
        components={{ Header: ListHeader }}
        firstItemIndex={firstItemIndex}
        initialTopMostItemIndex={{ index: "LAST", align: "end" }}
        // Short channels sit at the bottom, above the composer, like in other chat apps.
        alignToBottom
        increaseViewportBy={{ top: 600, bottom: 200 }}
        computeItemKey={(_, message) => message.id}
        // Stick to the bottom as messages arrive, but don't yank the user down while they read
        // older messages, unless it's their own message. Virtuoso only asks this when the number
        // of messages changes, or when autoscrollToBottom() is called below.
        followOutput={(isAtBottom) => {
          if (jumpToOwn.current) {
            jumpToOwn.current = false;
            return "smooth";
          }
          return isAtBottom ? "auto" : false;
        }}
        // Heights change without the number of messages changing: rows settling, images, the
        // composer growing. Stay on the last message through those.
        totalListHeightChanged={() => {
          if (settling.current) virtuoso.current?.scrollToIndex({ index: "LAST", align: "end" });
          else virtuoso.current?.autoscrollToBottom();
        }}
        atBottomThreshold={64}
        atBottomStateChange={setAtBottom}
        startReached={() => void loadOlder(channel)}
        itemContent={(index, message) => {
          const previous = messages[index - firstItemIndex - 1];
          const newDay = !previous || !isSameDay(previous.createdAt, message.createdAt);
          // Virtuoso measures this row's element to place everything. `flow-root` keeps the
          // margins of whatever is inside from leaking out of it, where they wouldn't be measured
          // and the list would end up a few pixels off.
          return (
            <div style={{ display: "flow-root" }}>
              {newDay && <DayDivider date={message.createdAt} />}
              <MessageItem
                message={message}
                compact={!newDay && isFollowUp(message, previous)}
                {...(message.profileUserId
                  ? {
                      wrapAuthor: (trigger: ReactNode) => (
                        <UserPopover userId={message.profileUserId!}>{trigger}</UserPopover>
                      ),
                    }
                  : {})}
                {...(() => {
                  const structure = channel.messages.cache.get(message.id);
                  if (!structure) return {};
                  return {
                    toolbar: toolbarFor(message, structure),
                    editor:
                      editingId === message.id ? (
                        <MessageEditor message={structure} onDone={() => setEditingId(null)} />
                      ) : undefined,
                    onToggleReaction: getMessageActions(structure).react
                      ? (emoji: string) =>
                          void run(`react:${message.id}`, "Couldn't react", () => toggleReaction(structure, emoji))
                      : undefined,
                  };
                })()}
              />
            </div>
          );
        }}
      />
      {!atBottom && (
        <Button
          size="xs"
          radius="xl"
          variant="filled"
          leftSection={<IconArrowDown size={14} />}
          pos="absolute"
          bottom={12}
          right={16}
          style={{ zIndex: 1 }}
          onClick={() => virtuoso.current?.scrollToIndex({ index: "LAST", behavior: "smooth" })}
        >
          Jump to present
        </Button>
      )}

      <Modal opened={confirmDelete !== null} onClose={() => setConfirmDelete(null)} title="Delete message?" size="sm">
        <Stack>
          <Text size="sm" lineClamp={4} style={{ whiteSpace: "pre-wrap" }}>
            {confirmDelete?.content || "This message"}
          </Text>
          <Text size="xs" c="dimmed">
            Tip: hold Shift when clicking delete to skip this.
          </Text>
          <Group justify="flex-end">
            <Button variant="default" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              color="red"
              onClick={() => {
                if (confirmDelete) remove(confirmDelete);
                setConfirmDelete(null);
              }}
            >
              Delete
            </Button>
          </Group>
        </Stack>
      </Modal>
    </Box>
  );
}
