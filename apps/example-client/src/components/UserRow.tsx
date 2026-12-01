import type { ReactNode } from "react";
import { Group, Stack, Text, UnstyledButton } from "@mantine/core";
import { UserAvatar, type PresenceKind } from "./UserAvatar";
import classes from "./UserRow.module.css";

interface UserRowProps {
  name: string;
  /** Under the name, e.g. the status text or "Incoming request". */
  detail: string;
  avatarUrl: string;
  presence?: PresenceKind;
  /** Buttons on the right, e.g. "Message" or "Accept". */
  actions?: ReactNode;
  /** Wraps the avatar and name, e.g. in a profile popover. */
  wrapProfile?: (trigger: ReactNode) => ReactNode;
}

/** A user in a list, like the friends list: avatar, name, a detail line and actions. */
export function UserRow({ name, detail, avatarUrl, presence, actions, wrapProfile = (t) => t }: UserRowProps) {
  return (
    <Group className={classes.row} gap="sm" wrap="nowrap" justify="space-between">
      {wrapProfile(
        <UnstyledButton className={classes.who}>
          <Group gap="sm" wrap="nowrap">
            <UserAvatar name={name} avatarUrl={avatarUrl} {...(presence ? { presence } : {})} />
            <Stack gap={0} style={{ minWidth: 0 }}>
              <Text size="sm" fw={600} truncate>
                {name}
              </Text>
              <Text size="xs" c="dimmed" truncate>
                {detail}
              </Text>
            </Stack>
          </Group>
        </UnstyledButton>,
      )}
      {actions && (
        <Group gap={6} wrap="nowrap" style={{ flexShrink: 0 }}>
          {actions}
        </Group>
      )}
    </Group>
  );
}
