import type { ReactNode } from "react";
import { Navigate, useLocation } from "react-router";
import { FullScreenLoader } from "../../components/FullScreenLoader";
import { useAuthState, type AuthState } from "../../stoat/auth";
import { ConnectionFailed } from "./ConnectionFailed";

/** Where to go once logged in, carried in the router's location state through login and onboarding. */
export interface ReturnTo {
  from?: string;
}

/**
 * Renders `children` only in the given auth status. Otherwise it shows a loader or error, or
 * redirects to the page for the current status. Each route says which status it belongs to, so
 * logging in, out or finishing onboarding moves the user to the right page automatically.
 *
 * A page that needs a login (or an invite link) is remembered on the way to the login page, and
 * the user is sent back to it once connected.
 */
export function RequireAuthStatus({ status, children }: { status: AuthState["status"]; children: ReactNode }) {
  const auth = useAuthState();
  const location = useLocation();
  if (auth.status === status) return children;

  const isAuthPage = location.pathname === "/login" || location.pathname === "/onboarding";
  const from = (location.state as ReturnTo | null)?.from ?? (isAuthPage ? undefined : location.pathname);
  const returnTo: ReturnTo = from ? { from } : {};

  switch (auth.status) {
    case "restoring":
      return <FullScreenLoader label="Restoring your session…" />;
    case "connecting":
      // The caches are empty until the first `ready`, so there's nothing to render yet.
      return <FullScreenLoader label="Connecting to Stoat…" />;
    case "failed":
      return <ConnectionFailed message={auth.message} />;
    case "loggedOut":
      return <Navigate to="/login" replace state={returnTo} />;
    case "onboarding":
      return <Navigate to="/onboarding" replace state={returnTo} />;
    case "ready":
      return <Navigate to={returnTo.from ?? "/"} replace />;
  }
}
