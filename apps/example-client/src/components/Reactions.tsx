import { Group, Text, Tooltip, UnstyledButton } from "@mantine/core";
import classes from "./Reactions.module.css";

export interface ReactionChip {
  emoji: string;
  imageUrl: string | null;
  name: string;
  count: number;
  mine: boolean;
}

/** The reactions under a message. Clicking one adds or removes the user's own, if they can react. */
export function Reactions({
  reactions,
  onToggle,
}: {
  reactions: ReactionChip[];
  onToggle?: ((emoji: string) => void) | undefined;
}) {
  if (reactions.length === 0) return null;
  return (
    <Group gap={4} mt={4}>
      {reactions.map((reaction) => (
        <Tooltip key={reaction.emoji} label={reaction.name} openDelay={400}>
          <UnstyledButton
            className={classes.chip}
            data-mine={reaction.mine || undefined}
            disabled={!onToggle}
            aria-pressed={reaction.mine}
            aria-label={`${reaction.name}, ${reaction.count}`}
            onClick={() => onToggle?.(reaction.emoji)}
          >
            {reaction.imageUrl ? <img src={reaction.imageUrl} alt={reaction.name} /> : <span>{reaction.emoji}</span>}
            <Text size="xs" fw={600} component="span">
              {reaction.count}
            </Text>
          </UnstyledButton>
        </Tooltip>
      ))}
    </Group>
  );
}
