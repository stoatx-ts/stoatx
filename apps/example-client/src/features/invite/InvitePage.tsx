import { useEffect, useState } from "react";
import { Alert, Avatar, Button, Center, Group, Loader, Stack, Text } from "@mantine/core";
import { IconAlertCircle, IconHash, IconUsers } from "@tabler/icons-react";
import { useNavigate, useParams } from "react-router";
import { Server, type InvitePreview } from "@stoatx/client";
import { AuthLayout } from "../../components/AuthLayout";
import { useAuthState } from "../../stoat/auth";
import { client } from "../../stoat/client";
import { describeError } from "../../stoat/errors";
import { paths } from "../../routes";
import type { ReturnTo } from "../auth/RequireAuthStatus";

/**
 * An invite link, like `/invite/abc123`: a preview of the server or group, then joining it.
 * The preview works without logging in, so the page can be shown to anyone; joining needs a login,
 * after which the user comes back here.
 *
 * See https://stoatx-ts.github.io/stoatx/guide/user-accounts#joining-servers-with-invites
 */
export function InvitePage() {
  const { code = "" } = useParams();
  const auth = useAuthState();
  const navigate = useNavigate();
  const [invite, setInvite] = useState<InvitePreview | null>(null);
  /** The invite couldn't be loaded. */
  const [notFound, setNotFound] = useState(false);
  /** Joining failed, e.g. banned. */
  const [error, setError] = useState<string | null>(null);
  const [joining, setJoining] = useState(false);

  useEffect(() => {
    let cancelled = false;
    setInvite(null);
    setNotFound(false);
    client.invites
      .fetch(code)
      .then((preview) => !cancelled && setInvite(preview))
      .catch(() => !cancelled && setNotFound(true));
    return () => {
      cancelled = true;
    };
  }, [code]);

  if (notFound) {
    return (
      <AuthLayout title="Invite not found">
        <Stack>
          <Alert color="red" icon={<IconAlertCircle />}>
            This invite is invalid or has expired.
          </Alert>
          <Button variant="light" onClick={() => navigate("/")}>
            Go home
          </Button>
        </Stack>
      </AuthLayout>
    );
  }

  if (!invite) {
    return (
      <Center mih="100dvh">
        <Loader />
      </Center>
    );
  }

  const isServer = invite.type === "Server";
  const name = isServer ? invite.serverName : invite.channelName;
  const icon = isServer ? invite.serverIcon : null;
  // Already in it: just open it.
  const destination = isServer
    ? client.servers.cache.has(invite.serverId)
      ? paths.server(invite.serverId, invite.channelId)
      : null
    : client.channels.cache.has(invite.channelId)
      ? paths.direct(invite.channelId)
      : null;

  async function join() {
    setJoining(true);
    setError(null);
    try {
      // The server or group is cached by the time accept() resolves, so it can be opened straight away.
      const joined = await client.invites.accept(code);
      navigate(joined instanceof Server ? paths.server(joined.id, invite!.channelId) : paths.direct(joined.id));
    } catch (err) {
      setJoining(false);
      setError(describeError(err));
    }
  }

  let action;
  if (auth.status === "loggedOut") {
    const returnTo: ReturnTo = { from: `/invite/${code}` };
    action = <Button onClick={() => navigate("/login", { state: returnTo })}>Log in to join</Button>;
  } else if (auth.status === "onboarding") {
    const returnTo: ReturnTo = { from: `/invite/${code}` };
    action = <Button onClick={() => navigate("/onboarding", { state: returnTo })}>Finish signing up to join</Button>;
  } else if (auth.status !== "ready") {
    action = <Button loading>Join</Button>;
  } else if (destination) {
    action = <Button onClick={() => navigate(destination)}>You're already in — open it</Button>;
  } else {
    action = (
      <Button loading={joining} onClick={() => void join()}>
        {isServer ? "Join server" : "Join group"}
      </Button>
    );
  }

  return (
    <AuthLayout title={name} description={`${invite.inviterName} invited you to join`}>
      <Stack align="center" gap="md">
        <Avatar src={icon?.previewURL ?? null} name={name} color="initials" size={80} radius="xl" />
        <Group gap="lg" c="dimmed">
          {isServer && (
            <Group gap={4}>
              <IconUsers size={16} />
              <Text size="sm">
                {invite.memberCount} member{invite.memberCount === 1 ? "" : "s"}
              </Text>
            </Group>
          )}
          {isServer && (
            <Group gap={4}>
              <IconHash size={16} />
              <Text size="sm">{invite.channelName}</Text>
            </Group>
          )}
        </Group>
        {error && (
          <Alert color="red" icon={<IconAlertCircle />} w="100%">
            {error}
          </Alert>
        )}
        {action}
      </Stack>
    </AuthLayout>
  );
}
