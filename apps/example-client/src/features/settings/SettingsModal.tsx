import { useCallback, useEffect, useState } from "react";
import {
  Alert,
  Badge,
  Button,
  Group,
  Loader,
  Modal,
  Paper,
  SegmentedControl,
  Stack,
  Tabs,
  Text,
  useMantineColorScheme,
} from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { IconAlertCircle, IconDevices, IconPalette } from "@tabler/icons-react";
import type { SessionInfo } from "@stoatx/client";
import { client } from "../../stoat/client";
import { describeError } from "../../stoat/errors";
import { loadSession } from "../../stoat/session";
import { saveColorScheme, type ColorSchemeSetting } from "../../stoat/settings";
import { useUserAction } from "../profile/useUserAction";

/** The user's settings: the colour scheme, and the devices they're logged in on. */
export function SettingsModal({ opened, onClose }: { opened: boolean; onClose: () => void }) {
  return (
    <Modal opened={opened} onClose={onClose} title="Settings" size="lg">
      <Tabs defaultValue="appearance" keepMounted={false}>
        <Tabs.List mb="md">
          <Tabs.Tab value="appearance" leftSection={<IconPalette size={16} />}>
            Appearance
          </Tabs.Tab>
          <Tabs.Tab value="devices" leftSection={<IconDevices size={16} />}>
            Devices
          </Tabs.Tab>
        </Tabs.List>
        <Tabs.Panel value="appearance">
          <Appearance />
        </Tabs.Panel>
        <Tabs.Panel value="devices">
          <Devices />
        </Tabs.Panel>
      </Tabs>
    </Modal>
  );
}

function Appearance() {
  const { colorScheme, setColorScheme } = useMantineColorScheme();

  function change(next: ColorSchemeSetting) {
    setColorScheme(next);
    // Saved as a synced setting, so the user's other devices switch too.
    saveColorScheme(next).catch((error: unknown) =>
      notifications.show({ color: "red", title: "Couldn't save the theme", message: describeError(error) }),
    );
  }

  return (
    <Stack gap="xs">
      <Text fw={600}>Theme</Text>
      <SegmentedControl
        value={colorScheme}
        onChange={(value) => change(value as ColorSchemeSetting)}
        data={[
          { value: "light", label: "Light" },
          { value: "dark", label: "Dark" },
          { value: "auto", label: "System" },
        ]}
      />
      <Text size="xs" c="dimmed">
        Saved to your account, so it follows you to your other devices running this app.
      </Text>
    </Stack>
  );
}

/**
 * Every device the account is logged in on has its own session. The current one is the session
 * this app saved when logging in.
 *
 * See https://stoatx-ts.github.io/stoatx/guide/user-accounts#managing-sessions
 */
function Devices() {
  const [sessions, setSessions] = useState<SessionInfo[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const { pending, run } = useUserAction();
  const currentId = loadSession()?.id;

  const load = useCallback(() => {
    setError(null);
    client.auth
      .fetchSessions()
      .then(setSessions)
      .catch((err: unknown) => setError(describeError(err)));
  }, []);

  useEffect(load, [load]);

  if (error) {
    return (
      <Alert color="red" icon={<IconAlertCircle />}>
        {error}
      </Alert>
    );
  }
  if (!sessions) return <Loader size="sm" />;

  // The current device first.
  const sorted = [...sessions].sort((a, b) => Number(b.id === currentId) - Number(a.id === currentId));
  const others = sessions.filter((session) => session.id !== currentId);

  return (
    <Stack gap="xs">
      {sorted.map((session) => (
        <Paper key={session.id} withBorder p="sm">
          <Group justify="space-between" wrap="nowrap">
            <Group gap="xs" wrap="nowrap" style={{ minWidth: 0 }}>
              <Text size="sm" fw={500} truncate>
                {session.name || "Unnamed device"}
              </Text>
              {session.id === currentId && (
                <Badge size="sm" variant="light" color="green">
                  This device
                </Badge>
              )}
            </Group>
            {session.id !== currentId && (
              <Button
                size="xs"
                variant="light"
                color="red"
                loading={pending === session.id}
                onClick={() =>
                  void run(session.id, "Couldn't log out that device", async () => {
                    await client.auth.revokeSession(session.id);
                    load();
                  })
                }
              >
                Log out
              </Button>
            )}
          </Group>
        </Paper>
      ))}
      {others.length > 0 && (
        <Button
          variant="subtle"
          color="red"
          mt="xs"
          loading={pending === "all"}
          onClick={() =>
            void run("all", "Couldn't log out your other devices", async () => {
              await client.auth.revokeAllSessions();
              load();
            })
          }
        >
          Log out all other devices
        </Button>
      )}
    </Stack>
  );
}
