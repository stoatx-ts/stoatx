import { useState } from "react";
import { notifications } from "@mantine/notifications";
import { describeError } from "../../stoat/errors";

/**
 * Runs actions like "add friend" or "block", remembering which one is in progress (to show a
 * spinner on its button) and showing a notification if it fails. The lists update themselves:
 * the client emits `userRelationship` when the change goes through.
 */
export function useUserAction() {
  const [pending, setPending] = useState<string | null>(null);

  async function run(key: string, failureTitle: string, action: () => Promise<unknown>): Promise<boolean> {
    setPending(key);
    try {
      await action();
      return true;
    } catch (error) {
      notifications.show({ color: "red", title: failureTitle, message: describeError(error) });
      return false;
    } finally {
      setPending(null);
    }
  }

  return { pending, run };
}
