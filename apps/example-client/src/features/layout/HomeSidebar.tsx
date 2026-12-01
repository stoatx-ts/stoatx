import { Badge, NavLink, ScrollArea, Stack, Text } from "@mantine/core";
import { IconUsers } from "@tabler/icons-react";
import { Link, useParams } from "react-router";
import { ChannelLink } from "../../components/ChannelLink";
import { SidebarHeader } from "../../components/SidebarHeader";
import { SidebarSection } from "../../components/SidebarSection";
import { describeChannel, DIRECT_CHANNEL_EVENTS, getDirectChannels } from "../../stoat/channels";
import { client } from "../../stoat/client";
import { channelMentions, channelUnread, isChannelMuted } from "../../stoat/notifications";
import { useClientVersion } from "../../stoat/useClientVersion";
import { paths } from "../../routes";
import { HEADER_HEIGHT } from "./constants";

/** Home's sidebar: the friends page, then Saved Notes, DMs and groups, most recent first. */
export function HomeSidebar({ onClose }: { onClose: () => void }) {
  // Also re-renders on `messageCreate`, which moves a conversation to the top.
  useClientVersion(DIRECT_CHANNEL_EVENTS);
  const { channelId } = useParams();
  const channels = getDirectChannels();
  const requests = client.users.incomingFriendRequests.size;

  return (
    <>
      <SidebarHeader title="Home" height={HEADER_HEIGHT} onClose={onClose} />
      <ScrollArea style={{ flex: 1 }} px="xs" py="xs">
        <Stack gap="xs">
          <NavLink
            component={Link}
            to={paths.home()}
            active={!channelId}
            label="Friends"
            leftSection={<IconUsers size={18} stroke={1.75} />}
            rightSection={
              requests > 0 ? (
                <Badge size="sm" color="red" circle={requests < 10}>
                  {requests}
                </Badge>
              ) : null
            }
            styles={{ root: { borderRadius: "var(--mantine-radius-md)" } }}
          />
          <SidebarSection title="Conversations">
            {channels.length === 0 && (
              <Text size="sm" c="dimmed" px="xs">
                No conversations yet.
              </Text>
            )}
            {channels.map((channel) => {
              const summary = describeChannel(channel);
              return (
                <ChannelLink
                  key={channel.id}
                  label={summary.name}
                  kind={summary.kind}
                  avatarUrl={summary.iconUrl}
                  to={paths.direct(channel.id)}
                  active={channel.id === channelId}
                  unread={channelUnread(channel)}
                  mentionCount={channelMentions(channel)}
                  muted={isChannelMuted(channel.id)}
                />
              );
            })}
          </SidebarSection>
        </Stack>
      </ScrollArea>
    </>
  );
}
