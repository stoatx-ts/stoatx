import { ScrollArea, SimpleGrid, Text, Tooltip, UnstyledButton } from "@mantine/core";
import classes from "./EmojiPicker.module.css";

export interface EmojiPickerChoice {
  emoji: string;
  name: string;
  /** For custom emojis; Unicode emojis are shown as text. */
  imageUrl: string | null;
}

/** A grid of emojis to pick from. */
export function EmojiPicker({ choices, onPick }: { choices: EmojiPickerChoice[]; onPick: (emoji: string) => void }) {
  if (choices.length === 0) {
    return (
      <Text size="sm" c="dimmed" p="xs">
        No reactions are allowed on this message.
      </Text>
    );
  }
  return (
    <ScrollArea.Autosize mah={240}>
      <SimpleGrid cols={8} spacing={2} verticalSpacing={2}>
        {choices.map((choice) => (
          <Tooltip key={choice.emoji} label={choice.name} openDelay={400}>
            <UnstyledButton className={classes.emoji} aria-label={choice.name} onClick={() => onPick(choice.emoji)}>
              {choice.imageUrl ? <img src={choice.imageUrl} alt={choice.name} /> : choice.emoji}
            </UnstyledButton>
          </Tooltip>
        ))}
      </SimpleGrid>
    </ScrollArea.Autosize>
  );
}
