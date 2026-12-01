import { useEffect } from "react";
import { useMantineColorScheme } from "@mantine/core";
import { getColorScheme } from "../../stoat/settings";
import { useClientVersion } from "../../stoat/useClientVersion";

/**
 * Applies the colour scheme saved in the user's synced settings: on connect, and when they change
 * it on another device (`settingsUpdate`). Changes made here are saved by the settings modal.
 */
export function useSyncedColorScheme(): void {
  const version = useClientVersion(["settingsUpdate"]);
  const { setColorScheme } = useMantineColorScheme();

  useEffect(() => {
    const saved = getColorScheme();
    if (saved) setColorScheme(saved);
  }, [version, setColorScheme]);
}
