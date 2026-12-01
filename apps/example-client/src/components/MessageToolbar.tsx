import { useState, type MouseEvent, type ReactNode } from "react";
import { ActionIcon, Group, Paper, Popover, Tooltip } from "@mantine/core";
import { IconArrowBackUp, IconMoodSmile, IconPencil, IconPin, IconPinnedOff, IconTrash } from "@tabler/icons-react";
import { EmojiPicker, type EmojiPickerChoice } from "./EmojiPicker";

interface MessageToolbarProps {
  pinned: boolean;
  /** Emojis to offer, or `undefined` if the user can't react. */
  emojiChoices?: EmojiPickerChoice[] | undefined;
  onReact: (emoji: string) => void;
  onReply?: (() => void) | undefined;
  onEdit?: (() => void) | undefined;
  onTogglePin?: (() => void) | undefined;
  /** `skipConfirm` is true when Shift is held. */
  onDelete?: ((skipConfirm: boolean) => void) | undefined;
}

/** The buttons that appear when hovering a message. Only the actions passed in are shown. */
export function MessageToolbar({
  pinned,
  emojiChoices,
  onReact,
  onReply,
  onEdit,
  onTogglePin,
  onDelete,
}: MessageToolbarProps) {
  const [picking, setPicking] = useState(false);

  const button = (label: string, icon: ReactNode, onClick: (event: MouseEvent) => void, color = "gray") => (
    // No tooltips while the picker is open: one reopening as the picker closes made them flicker.
    <Tooltip label={label} openDelay={300} disabled={picking}>
      <ActionIcon variant="subtle" color={color} aria-label={label} onClick={onClick}>
        {icon}
      </ActionIcon>
    </Tooltip>
  );

  return (
    // `data-picking` keeps the toolbar visible while the picker is open (see MessageItem.module.css).
    <Paper withBorder shadow="sm" p={2} data-picking={picking || undefined}>
      <Group gap={0} wrap="nowrap">
        {emojiChoices && (
          <Popover
            opened={picking}
            onChange={setPicking}
            position="bottom-end"
            shadow="md"
            // Close instantly. While a closing picker fades out under the cursor, the message
            // isn't hovered, so the toolbar (and the picker's anchor) hide; the picker then jumps
            // away, the message is hovered again, and the toolbar flickers until the fade ends.
            transitionProps={{ duration: 0 }}
          >
            <Popover.Target>
              {button("Add reaction", <IconMoodSmile size={18} />, () => setPicking((open) => !open))}
            </Popover.Target>
            <Popover.Dropdown p={4}>
              <EmojiPicker
                choices={emojiChoices}
                onPick={(emoji) => {
                  setPicking(false);
                  // Let go of the focus the click gave the button, so the toolbar can hide again.
                  if (document.activeElement instanceof HTMLElement) document.activeElement.blur();
                  onReact(emoji);
                }}
              />
            </Popover.Dropdown>
          </Popover>
        )}
        {onReply && button("Reply", <IconArrowBackUp size={18} />, onReply)}
        {onEdit && button("Edit", <IconPencil size={18} />, onEdit)}
        {onTogglePin &&
          button(pinned ? "Unpin" : "Pin", pinned ? <IconPinnedOff size={18} /> : <IconPin size={18} />, onTogglePin)}
        {onDelete &&
          button(
            "Delete (Shift to skip confirming)",
            <IconTrash size={18} />,
            (event) => onDelete(event.shiftKey),
            "red",
          )}
      </Group>
    </Paper>
  );
}
