import { forwardRef } from "react";
import { Avatar, Indicator } from "@mantine/core";

export type PresenceKind = "online" | "idle" | "focus" | "busy" | "offline";

const PRESENCE: Record<PresenceKind, { color: string; label: string }> = {
  online: { color: "green", label: "Online" },
  idle: { color: "yellow", label: "Idle" },
  focus: { color: "blue", label: "Focus" },
  busy: { color: "red", label: "Busy" },
  offline: { color: "gray", label: "Offline" },
};

interface UserAvatarProps {
  name: string;
  avatarUrl: string | null;
  /** Shows a presence dot; leave it out to show the avatar alone. */
  presence?: PresenceKind;
  size?: number;
}

/** A user's avatar, with a dot showing whether they're online. */
export const UserAvatar = forwardRef<HTMLDivElement, UserAvatarProps>(function UserAvatar(
  { name, avatarUrl, presence, size = 40 },
  ref,
) {
  const avatar = <Avatar ref={ref} src={avatarUrl} alt={name} name={name} color="initials" size={size} />;
  if (!presence) return avatar;
  const { color, label } = PRESENCE[presence];
  return (
    <Indicator
      color={color}
      size={Math.max(10, Math.round(size / 4))}
      offset={Math.round(size / 7)}
      position="bottom-end"
      // Sized to the avatar, not its container, so the dot stays on the avatar's corner.
      inline
      withBorder
      aria-label={label}
    >
      {avatar}
    </Indicator>
  );
});

/** The label for a presence, e.g. "Idle". */
export function presenceLabel(presence: PresenceKind): string {
  return PRESENCE[presence].label;
}
