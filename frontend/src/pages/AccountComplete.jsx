import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { api, resetCsrf } from "../api.js";
import { useAction } from "../hooks/index.js";
import { Field, Icon, Notice } from "../components/index.js";

import { NewPasswords } from "../components/NewPasswords.jsx";
import { AuthLayout } from "../layouts/AuthLayout.jsx";

export function AccountComplete({ setup = false }) {
  const [token, setToken] = useState(
    () => new URLSearchParams(window.location.hash.slice(1)).get("token") || "",
  );
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [account, setAccount] = useState(null);
  const action = useAction();
  useEffect(() => {
    // Keep the secret in memory only, never query strings, storage, or analytics.
    window.history.replaceState(
      window.history.state,
      "",
      window.location.pathname + window.location.search,
    );
  }, []);
  async function submit(event) {
    event.preventDefault();
    if (password !== confirm)
      return action.setMessage({
        type: "error",
        text: "The passwords do not match.",
      });
    await action.run(async () => {
      const response = await api(
        setup ? "/api/auth/setup/complete" : "/api/auth/reset/complete",
        {
          method: "POST",
          body: { token, password, ...(setup ? { username } : {}) },
        },
      );
      setAccount(response.account);
      setToken("");
      setPassword("");
      setConfirm("");
      resetCsrf();
    });
  }
  return (
    <AuthLayout
      admin={account?.role === "admin"}
      title={
        account
          ? "You’re ready to sign in."
          : setup
            ? "Choose your sign-in details."
            : "Choose a new password."
      }
      description={
        account
          ? `Your username is ${account.username}. Use it with your password to sign in.`
          : "Keep your password unique to this account. You can paste one from your password manager."
      }
    >
      <Notice message={action.message} />
      {account ? (
        <>
          <p className="notice success">
            {setup
              ? "Your account is ready."
              : "Your password is reset and all previous sessions are signed out."}
          </p>
          <Link
            className="button full"
            to={
              account.role === "admin"
                ? "/admin/login"
                : setup
                  ? "/enter"
                  : "/bowler-hub"
            }
          >
            Go to sign in <Icon />
          </Link>
        </>
      ) : !token ? (
        <>
          <p className="notice info">
            Open the full link from your email. If you refreshed this page,
            request another link.
          </p>
          <Link
            className="text-link"
            to={setup ? "/account/create" : "/account/recover"}
          >
            Request a new link
          </Link>
          <Link className="text-link" to="/account/recover?role=admin">
            Administrator account recovery
          </Link>
        </>
      ) : (
        <form onSubmit={submit}>
          <fieldset disabled={action.busy}>
            <legend className="sr-only">
              {setup ? "Choose account credentials" : "Reset password"}
            </legend>
            {setup && (
              <Field
                label="Username"
                name="username"
                autoComplete="username"
                autoCapitalize="none"
                spellCheck={false}
                minLength={3}
                maxLength={32}
                pattern="[A-Za-z0-9][A-Za-z0-9._\-]{2,31}"
                hint="3–32 letters, numbers, dots, underscores or hyphens. Usernames are case-insensitive."
                required
                value={username}
                onChange={(event) => setUsername(event.target.value)}
              />
            )}
            <NewPasswords {...{ password, setPassword, confirm, setConfirm }} />
            <button className="button full">
              {action.busy
                ? "Saving securely…"
                : setup
                  ? "Create username and password"
                  : "Reset password"}{" "}
              <Icon />
            </button>
          </fieldset>
          {action.message?.type === "error" && (
            <Link
              className="text-link"
              to={setup ? "/account/create" : "/account/recover"}
            >
              Need a new email link?
            </Link>
          )}
        </form>
      )}
    </AuthLayout>
  );
}
