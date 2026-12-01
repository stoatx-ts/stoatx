import { useState, type KeyboardEvent } from "react";
import { Stack, Text, Textarea } from "@mantine/core";
import { notifications } from "@mantine/notifications";
import type { Message } from "@stoatx/client";
import { describeError } from "../../stoat/errors";
import { MAX_MESSAGE_LENGTH } from "../../stoat/messages";

/**
 * Editing a message in place: Enter saves, Shift+Enter adds a line, Escape cancels. The list shows
 * the new text when `messageUpdate` arrives.
 */
export function MessageEditor({ message, onDone }: { message: Message; onDone: () => void }) {
  const [text, setText] = useState(message.content ?? "");
  const [saving, setSaving] = useState(false);

  async function save() {
    const content = text.trim();
    if (content === (message.content ?? "").trim()) return onDone();
    if (!content && message.attachments.length === 0) {
      notifications.show({ color: "red", title: "A message can't be empty", message: "Delete it instead." });
      return;
    }
    setSaving(true);
    try {
      await message.edit(content);
      onDone();
    } catch (error) {
      notifications.show({ color: "red", title: "Couldn't edit the message", message: describeError(error) });
      setSaving(false);
    }
  }

  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    if (event.key === "Escape") {
      event.preventDefault();
      onDone();
    } else if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
      event.preventDefault();
      void save();
    }
  }

  return (
    <Stack gap={4} py={4}>
      <Textarea
        autosize
        autoFocus
        minRows={1}
        maxRows={10}
        maxLength={MAX_MESSAGE_LENGTH}
        aria-label="Edit message"
        value={text}
        disabled={saving}
        onChange={(event) => setText(event.currentTarget.value)}
        onKeyDown={onKeyDown}
        // Put the cursor at the end, not the start.
        onFocus={(event) => event.currentTarget.setSelectionRange(text.length, text.length)}
      />
      <Text size="xs" c="dimmed">
        Escape to cancel · Enter to save
      </Text>
    </Stack>
  );
}
