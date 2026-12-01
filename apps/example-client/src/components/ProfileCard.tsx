import type { ReactNode } from "react";
import { Badge, Box, Divider, Group, Skeleton, Stack, Text } from "@mantine/core";
import { UserAvatar, presenceLabel, type PresenceKind } from "./UserAvatar";

interface ProfileCardProps {
  name: string;
  tag: string;
  avatarUrl: string;
  presence: PresenceKind;
  statusText: string | null;
  bot: boolean;
  /** The profile's background image. */
  backgroundUrl: string | null;
  /** "About me". `undefined` while it loads. */
  about: string | null | undefined;
  /** Names of mutual servers, and how many mutual friends. `undefined` while loading, `null` for yourself. */
  mutual: { servers: string[]; friends: number } | null | undefined;
  /** Buttons at the bottom, e.g. "Message" and "Add friend". */
  actions?: ReactNode;
}

/** A user's profile, as shown in a popover. */
export function ProfileCard(props: ProfileCardProps) {
  const { name, tag, avatarUrl, presence, statusText, bot, backgroundUrl, about, mutual, actions } = props;
  return (
    <Stack gap={0} w={300}>
      <Box
        h={90}
        style={{
          borderRadius: "var(--mantine-radius-md) var(--mantine-radius-md) 0 0",
          background: backgroundUrl
            ? `center / cover no-repeat url("${backgroundUrl}")`
            : "var(--mantine-primary-color-light)",
        }}
      />
      <Stack gap="sm" p="md" pt={0}>
        <Box mt={-36}>
          <UserAvatar name={name} avatarUrl={avatarUrl} presence={presence} size={72} />
        </Box>
        <Stack gap={2}>
          <Group gap={6} wrap="nowrap">
            <Text fw={700} size="lg" truncate>
              {name}
            </Text>
            {bot && (
              <Badge size="xs" variant="light">
                Bot
              </Badge>
            )}
          </Group>
          <Text size="sm" c="dimmed">
            {tag}
          </Text>
          <Text size="xs" c="dimmed">
            {statusText ?? presenceLabel(presence)}
          </Text>
        </Stack>

        {about === undefined ? (
          <Skeleton h={32} />
        ) : (
          about && (
            <>
              <Divider />
              <Stack gap={4}>
                <Text size="xs" fw={700} tt="uppercase" c="dimmed">
                  About me
                </Text>
                <Text size="sm" style={{ whiteSpace: "pre-wrap", overflowWrap: "anywhere" }} lineClamp={6}>
                  {about}
                </Text>
              </Stack>
            </>
          )
        )}

        {mutual === undefined ? (
          <Skeleton h={16} />
        ) : (
          mutual &&
          (mutual.servers.length > 0 || mutual.friends > 0) && (
            <Text size="xs" c="dimmed">
              {[
                mutual.servers.length > 0 &&
                  `${mutual.servers.length} mutual server${mutual.servers.length === 1 ? "" : "s"}: ${mutual.servers.slice(0, 3).join(", ")}${mutual.servers.length > 3 ? "…" : ""}`,
                mutual.friends > 0 && `${mutual.friends} mutual friend${mutual.friends === 1 ? "" : "s"}`,
              ]
                .filter(Boolean)
                .join(" · ")}
            </Text>
          )
        )}

        {actions && <Group gap="xs">{actions}</Group>}
      </Stack>
    </Stack>
  );
}
