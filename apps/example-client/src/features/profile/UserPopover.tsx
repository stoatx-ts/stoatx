import { useEffect, useState, type ReactNode } from "react";
import { Button, Popover, Text } from "@mantine/core";
import { useDisclosure } from "@mantine/hooks";
import { IconMessageCircle, IconUserCheck, IconUserMinus, IconUserOff, IconUserPlus } from "@tabler/icons-react";
import { useNavigate } from "react-router";
import { ProfileCard } from "../../components/ProfileCard";
import { client } from "../../stoat/client";
import { useClientVersion } from "../../stoat/useClientVersion";
import { describeUser, openDM, USER_EVENTS } from "../../stoat/users";
import { paths } from "../../routes";
import { useUserAction } from "./useUserAction";

/** Opens a user's profile when `children` is clicked. */
export function UserPopover({ userId, children }: { userId: string; children: ReactNode }) {
  const [opened, { toggle, close }] = useDisclosure();
  return (
    <Popover opened={opened} onChange={(open) => !open && close()} position="right-start" shadow="md" withinPortal>
      <Popover.Target>
        <span onClick={toggle} style={{ cursor: "pointer", display: "inline-flex", minWidth: 0 }}>
          {children}
        </span>
      </Popover.Target>
      {/* The dropdown only mounts while open, so the profile is only fetched when it's looked at. */}
      <Popover.Dropdown p={0}>
        <ProfileDropdown userId={userId} onClose={close} />
      </Popover.Dropdown>
    </Popover>
  );
}

interface LoadedProfile {
  about: string | null;
  backgroundUrl: string | null;
  mutual: { servers: string[]; friends: number } | null;
}

function ProfileDropdown({ userId, onClose }: { userId: string; onClose: () => void }) {
  useClientVersion(USER_EVENTS);
  const navigate = useNavigate();
  const { pending, run } = useUserAction();
  const [loaded, setLoaded] = useState<LoadedProfile | null>(null);
  const user = client.users.cache.get(userId);
  const self = userId === client.user?.id;

  // The profile ("about me", background) and what you have in common aren't part of the user
  // object; they're fetched when the profile is opened.
  useEffect(() => {
    if (!user) return;
    let cancelled = false;
    void Promise.all([
      user.fetchProfile().catch(() => null),
      self ? Promise.resolve(null) : user.fetchMutual().catch(() => null),
    ]).then(([profile, mutual]) => {
      if (cancelled) return;
      setLoaded({
        about: profile?.content ?? null,
        backgroundUrl: profile?.background?.previewURL ?? null,
        mutual: mutual && {
          servers: mutual.serverIds.flatMap((id) => client.servers.cache.get(id)?.name ?? []),
          friends: mutual.userIds.length,
        },
      });
    });
    return () => {
      cancelled = true;
    };
  }, [user, self]);

  if (!user) {
    return (
      <Text size="sm" c="dimmed" p="md">
        This user isn't available.
      </Text>
    );
  }

  const view = describeUser(user);

  async function message() {
    const ok = await run("message", "Couldn't open the conversation", async () => {
      const channelId = await openDM(userId);
      navigate(paths.direct(channelId));
    });
    if (ok) onClose();
  }

  const button = (key: string, label: string, icon: ReactNode, action: () => Promise<unknown>, color?: string) => (
    <Button
      key={key}
      size="xs"
      variant={key === "message" ? "filled" : "light"}
      {...(color ? { color } : {})}
      leftSection={icon}
      loading={pending === key}
      disabled={pending !== null && pending !== key}
      onClick={() => void run(key, `Couldn't ${label.toLowerCase()}`, action)}
    >
      {label}
    </Button>
  );

  // What you can do depends on your relationship with them.
  const actions = self
    ? null
    : [
        view.relationship !== "Blocked" &&
          button("message", "Message", <IconMessageCircle size={14} />, () => message()),
        view.relationship === "Friend" &&
          button("remove", "Remove friend", <IconUserMinus size={14} />, () => user.removeFriend(), "gray"),
        view.relationship === "None" &&
          !view.bot &&
          button("add", "Add friend", <IconUserPlus size={14} />, () => user.addFriend()),
        view.relationship === "Incoming" &&
          button("accept", "Accept request", <IconUserCheck size={14} />, () => user.addFriend()),
        view.relationship === "Outgoing" &&
          button("cancel", "Cancel request", <IconUserMinus size={14} />, () => user.removeFriend(), "gray"),
        view.relationship === "Blocked"
          ? button("unblock", "Unblock", <IconUserOff size={14} />, () => user.unblock(), "red")
          : button("block", "Block", <IconUserOff size={14} />, () => user.block(), "red"),
      ];

  return (
    <ProfileCard
      name={view.name}
      tag={view.tag}
      avatarUrl={view.avatarUrl}
      presence={view.presence}
      statusText={view.statusText}
      bot={view.bot}
      backgroundUrl={loaded?.backgroundUrl ?? null}
      about={loaded ? loaded.about : undefined}
      mutual={self ? null : loaded ? loaded.mutual : undefined}
      actions={actions}
    />
  );
}
