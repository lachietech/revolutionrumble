import { useState } from "react";
import { Link } from "react-router-dom";
import { api, resetCsrf } from "../api.js";
import { useAction, useResource } from "../hooks/index.js";
import { Icon, Notice, Resource } from "../components/index.js";

import { PasswordField } from "../components/PasswordField.jsx";
import { NewPasswords } from "../components/NewPasswords.jsx";
import { AuthLayout } from "../layouts/AuthLayout.jsx";

export function AccountSecurity() {
  const session = useResource("/api/auth/session");
  const [currentPassword, setCurrentPassword] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [done, setDone] = useState(false);
  const action = useAction();
  const admin = session.data?.account?.role === "admin";
  async function submit(event) {
    event.preventDefault();
    if (password !== confirm)
      return action.setMessage({
        type: "error",
        text: "The passwords do not match.",
      });
    await action.run(async () => {
      await api("/api/auth/password", {
        method: "POST",
        body: { currentPassword, password },
      });
      setCurrentPassword("");
      setPassword("");
      setConfirm("");
      setDone(true);
      resetCsrf();
    });
  }
  return (
    <AuthLayout
      admin={admin}
      title="Account security."
      description={
        done
          ? "Your password is updated. Sign in again to continue."
          : session.data?.account
            ? `Signed in as ${session.data.account.username}. Changing your password signs out every session, including this one.`
            : "Sign in to manage your password."
      }
    >
      <Resource resource={session}>
        <Notice message={action.message} />
        {done ? (
          <>
            <p className="notice success">
              Password updated. Sign in again with your new password.
            </p>
            <Link
              className="button full"
              to={admin ? "/admin/login" : "/bowler-hub"}
            >
              Sign in
            </Link>
          </>
        ) : session.data?.authenticated ? (
          <form onSubmit={submit}>
            <fieldset disabled={action.busy}>
              <legend className="sr-only">Change password</legend>
              <PasswordField
                label="Current password"
                name="current-password"
                value={currentPassword}
                onChange={(event) => setCurrentPassword(event.target.value)}
              />
              <NewPasswords
                {...{ password, setPassword, confirm, setConfirm }}
              />
              <button className="button full">
                {action.busy ? "Updating…" : "Change password and sign out"}{" "}
                <Icon />
              </button>
            </fieldset>
          </form>
        ) : (
          <div className="auth-links">
            <Link className="text-link" to="/bowler-hub">
              Bowler sign in
            </Link>
            <Link className="text-link" to="/admin/login">
              Admin sign in
            </Link>
          </div>
        )}
      </Resource>
    </AuthLayout>
  );
}
