import { useState, type FormEvent } from "react";
import { Button, Group, Stack, Text, TextInput } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { client } from "../../stoat/client";
import { describeError } from "../../stoat/errors";

/** Usernames with their discriminator, e.g. `alice#1234`. Stoat needs both to find someone. */
const TAG_PATTERN = /^[^#\s]{2,32}#\d{4}$/;

/** Sending a friend request by username. */
export function AddFriend() {
  const [tag, setTag] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const valid = TAG_PATTERN.test(tag.trim());

  async function submit(event: FormEvent) {
    event.preventDefault();
    setError(null);
    setSending(true);
    try {
      const user = await client.users.sendFriendRequest(tag.trim());
      notifications.show({
        color: "green",
        title: "Friend request sent",
        message: `${user.displayName ?? user.username} will see it under Pending.`,
      });
      setTag("");
    } catch (err) {
      setError(describeError(err));
    } finally {
      setSending(false);
    }
  }

  return (
    <form onSubmit={submit}>
      <Stack gap="xs" maw={560}>
        <Text fw={700}>Add a friend</Text>
        <Text size="sm" c="dimmed">
          Enter their username and discriminator, like alice#1234. It's shown on their profile.
        </Text>
        <Group gap="xs" align="flex-start" wrap="nowrap">
          <TextInput
            style={{ flex: 1 }}
            placeholder="username#1234"
            aria-label="Username and discriminator"
            autoComplete="off"
            value={tag}
            error={error}
            onChange={(event) => {
              setTag(event.currentTarget.value);
              setError(null);
            }}
          />
          <Button type="submit" loading={sending} disabled={!valid}>
            Send request
          </Button>
        </Group>
      </Stack>
    </form>
  );
}
