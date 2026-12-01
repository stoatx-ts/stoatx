import { useState } from "react";
import { Anchor, Button, Modal, Stack, Text } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import { client } from "../../stoat/client";
import { describeError } from "../../stoat/errors";
import { useClientVersion } from "../../stoat/useClientVersion";

const date = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

/**
 * When Stoat updates a policy, like its terms of service, users have to acknowledge it. The
 * pending changes are loaded on connect; this asks once, then acknowledges them all.
 *
 * See https://stoatx-ts.github.io/stoatx/guide/user-accounts#policy-changes
 */
export function PolicyChangesModal() {
  // `ready` (always watched) reloads the pending changes.
  useClientVersion([]);
  const [acknowledging, setAcknowledging] = useState(false);
  // acknowledgePolicyChanges() empties the list without an event, so re-render ourselves.
  const [, rerender] = useState(0);
  const changes = client.auth.policyChanges;

  async function acknowledge() {
    setAcknowledging(true);
    try {
      await client.auth.acknowledgePolicyChanges();
      rerender((n) => n + 1);
    } catch (error) {
      notifications.show({ color: "red", title: "Couldn't save that", message: describeError(error) });
    } finally {
      setAcknowledging(false);
    }
  }

  return (
    <Modal
      opened={changes.length > 0}
      onClose={() => {}}
      withCloseButton={false}
      closeOnClickOutside={false}
      closeOnEscape={false}
      title="Policy updates"
    >
      <Stack>
        {changes.map((change) => (
          <Stack key={change.url} gap={4}>
            <Text size="sm">{change.description}</Text>
            <Text size="xs" c="dimmed">
              Takes effect {date.format(change.effectiveAt)} ·{" "}
              <Anchor href={change.url} target="_blank" rel="noreferrer" size="xs">
                Read it
              </Anchor>
            </Text>
          </Stack>
        ))}
        <Button loading={acknowledging} onClick={() => void acknowledge()}>
          Got it
        </Button>
      </Stack>
    </Modal>
  );
}
