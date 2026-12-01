import { Box, Divider } from "@mantine/core";

const format = new Intl.DateTimeFormat(undefined, { dateStyle: "long" });

/**
 * Separates messages from different days. Spaced with padding, not margins: the message list
 * measures each row's element, and a margin at its edge would be left out of the measurement.
 */
export function DayDivider({ date }: { date: Date }) {
  return (
    <Box px="md" py="sm">
      <Divider label={format.format(date)} labelPosition="center" />
    </Box>
  );
}
