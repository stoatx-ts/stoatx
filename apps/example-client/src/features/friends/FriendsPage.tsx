import type { ReactNode } from "react";
import { ActionIcon, Badge, Box, EmptyState, ScrollArea, Stack, Tabs, Text, Tooltip } from "@mantine/core";
import { IconCheck, IconMessageCircle, IconUserMinus, IconUserOff, IconUsers, IconX } from "@tabler/icons-react";
import { useNavigate } from "react-router";
import { UserRow } from "../../components/UserRow";
import { client } from "../../stoat/client";
import { useClientVersion } from "../../stoat/useClientVersion";
import { getFriendLists, openDM, USER_EVENTS, type UserView } from "../../stoat/users";
import { paths } from "../../routes";
import { UserPopover } from "../profile/UserPopover";
import { useUserAction } from "../profile/useUserAction";
import { AddFriend } from "./AddFriend";

/**
 * Home with no conversation open: your friends, friend requests and blocked users. The lists are
 * loaded on connect and kept up to date by the client, including changes from the other side.
 */
export function FriendsPage() {
  useClientVersion(USER_EVENTS);
  const lists = getFriendLists();
  const pendingCount = lists.incoming.length;

  return (
    <Tabs
      defaultValue={lists.online.length > 0 ? "online" : "all"}
      keepMounted={false}
      style={{ flex: 1, minHeight: 0 }}
    >
      <Stack gap={0} h="100%">
        <Tabs.List px="md" pt="xs">
          <Tabs.Tab value="online">Online</Tabs.Tab>
          <Tabs.Tab value="all">All</Tabs.Tab>
          <Tabs.Tab
            value="pending"
            rightSection={
              pendingCount > 0 ? (
                <Badge size="xs" color="red" circle={pendingCount < 10}>
                  {pendingCount}
                </Badge>
              ) : null
            }
          >
            Pending
          </Tabs.Tab>
          <Tabs.Tab value="blocked">Blocked</Tabs.Tab>
          <Tabs.Tab value="add" c="green">
            Add friend
          </Tabs.Tab>
        </Tabs.List>

        <ScrollArea style={{ flex: 1 }}>
          <Box p="md">
            <Tabs.Panel value="online">
              <FriendList title={`Online — ${lists.online.length}`} users={lists.online} kind="friend" />
            </Tabs.Panel>
            <Tabs.Panel value="all">
              <FriendList title={`All friends — ${lists.all.length}`} users={lists.all} kind="friend" />
            </Tabs.Panel>
            <Tabs.Panel value="pending">
              <Stack gap="lg">
                <FriendList title={`Incoming — ${lists.incoming.length}`} users={lists.incoming} kind="incoming" />
                <FriendList title={`Sent — ${lists.outgoing.length}`} users={lists.outgoing} kind="outgoing" />
              </Stack>
            </Tabs.Panel>
            <Tabs.Panel value="blocked">
              <FriendList title={`Blocked — ${lists.blocked.length}`} users={lists.blocked} kind="blocked" />
            </Tabs.Panel>
            <Tabs.Panel value="add">
              <AddFriend />
            </Tabs.Panel>
          </Box>
        </ScrollArea>
      </Stack>
    </Tabs>
  );
}

type ListKind = "friend" | "incoming" | "outgoing" | "blocked";

const DETAIL: Record<Exclude<ListKind, "friend">, string> = {
  incoming: "Incoming friend request",
  outgoing: "Outgoing friend request",
  blocked: "Blocked",
};

function FriendList({ title, users, kind }: { title: string; users: UserView[]; kind: ListKind }) {
  const navigate = useNavigate();
  const { pending, run } = useUserAction();

  if (users.length === 0) {
    return kind === "outgoing" ? null : (
      <EmptyState
        icon={<IconUsers size={32} />}
        withIndicatorBackground
        title={
          kind === "friend" ? "No one here yet" : kind === "blocked" ? "You haven't blocked anyone" : "No requests"
        }
        description={
          kind === "friend" ? "Add friends with their username and discriminator, like alice#1234." : undefined
        }
        mt="xl"
      />
    );
  }

  const action = (
    user: UserView,
    key: string,
    label: string,
    icon: ReactNode,
    act: () => Promise<unknown>,
    color = "gray",
  ) => (
    <Tooltip label={label} key={key}>
      <ActionIcon
        variant="light"
        color={color}
        radius="xl"
        size="lg"
        aria-label={label}
        loading={pending === `${user.id}:${key}`}
        onClick={() => void run(`${user.id}:${key}`, `Couldn't ${label.toLowerCase()}`, act)}
      >
        {icon}
      </ActionIcon>
    </Tooltip>
  );

  return (
    <Stack gap={4}>
      <Text size="xs" fw={700} tt="uppercase" c="dimmed" px="sm" pb={4}>
        {title}
      </Text>
      {users.map((user) => {
        const target = () => client.users.cache.get(user.id)!;
        let actions: ReactNode;
        switch (kind) {
          case "friend":
            actions = [
              action(user, "message", "Message", <IconMessageCircle size={18} />, async () =>
                navigate(paths.direct(await openDM(user.id))),
              ),
              action(
                user,
                "remove",
                "Remove friend",
                <IconUserMinus size={18} />,
                () => target().removeFriend(),
                "red",
              ),
            ];
            break;
          case "incoming":
            actions = [
              action(user, "accept", "Accept", <IconCheck size={18} />, () => target().addFriend(), "green"),
              action(user, "decline", "Decline", <IconX size={18} />, () => target().removeFriend(), "red"),
            ];
            break;
          case "outgoing":
            actions = action(
              user,
              "cancel",
              "Cancel request",
              <IconX size={18} />,
              () => target().removeFriend(),
              "red",
            );
            break;
          case "blocked":
            actions = action(user, "unblock", "Unblock", <IconUserOff size={18} />, () => target().unblock(), "red");
            break;
        }
        return (
          <UserRow
            key={user.id}
            name={user.name}
            detail={kind === "friend" ? (user.statusText ?? user.tag) : DETAIL[kind]}
            avatarUrl={user.avatarUrl}
            {...(kind === "friend" ? { presence: user.presence } : {})}
            actions={actions}
            wrapProfile={(trigger) => <UserPopover userId={user.id}>{trigger}</UserPopover>}
          />
        );
      })}
    </Stack>
  );
}
