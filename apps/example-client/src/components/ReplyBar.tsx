import { CloseButton, Group, Paper, Switch, Text } from "@mantine/core";
import { IconArrowBackUp } from "@tabler/icons-react";

interface ReplyBarProps {
  authorName: string;
  /** Whether the author is notified of the reply. */
  mention: boolean;
  onMentionChange: (mention: boolean) => void;
  onCancel: () => void;
}

/** "Replying to Alice" above the composer. */
export function ReplyBar({ authorName, mention, onMentionChange, onCancel }: ReplyBarProps) {
  return (
    <Paper withBorder px="sm" py={6}>
      <Group justify="space-between" wrap="nowrap" gap="sm">
        <Group gap={6} wrap="nowrap" style={{ minWidth: 0 }}>
          <IconArrowBackUp size={16} style={{ flexShrink: 0 }} />
          <Text size="sm" truncate>
            Replying to <b>{authorName}</b>
          </Text>
        </Group>
        <Group gap="sm" wrap="nowrap">
          <Switch
            size="xs"
            label="Mention"
            checked={mention}
            onChange={(event) => onMentionChange(event.currentTarget.checked)}
          />
          <CloseButton size="sm" aria-label="Cancel reply" onClick={onCancel} />
        </Group>
      </Group>
    </Paper>
  );
}
