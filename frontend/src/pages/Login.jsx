import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { api, resetCsrf } from "../api.js";
import { useAction } from "../hooks/index.js";
import { Field, Icon, Notice } from "../components/index.js";

import { PasswordField } from "../components/PasswordField.jsx";

import { AuthLayout } from "../layouts/AuthLayout.jsx";

export function Login({ entry = false, onSuccess }) {
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const action = useAction();
  const navigate = useNavigate();
  async function submit(event) {
    event.preventDefault();
    await action.run(async () => {
      try {
        await api("/api/auth/login", {
          method: "POST",
          body: { username, password, role: "bowler" },
        });
      } finally {
        setPassword("");
      }
      resetCsrf();
      if (onSuccess) onSuccess();
      else navigate("/bowler-hub", { replace: true });
    });
  }
  return (
    <AuthLayout
      title={entry ? "Sign in to enter an event." : "Welcome to your hub."}
      description={
        entry
          ? "A bowler account is required to reserve squads and enter tournaments. Sign in below, or create your account to get started."
          : "Sign in with your username and password."
      }
    >
      <Notice message={action.message} />
      <form onSubmit={submit}>
        <fieldset disabled={action.busy}>
          <legend className="sr-only">Bowler sign in</legend>
          <Field
            label="Username"
            name="username"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={32}
            required
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
          <PasswordField
            name="password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
          <button className="button full">
            {action.busy ? "Signing in…" : "Sign in"} <Icon />
          </button>
        </fieldset>
      </form>
      <div className="auth-links">
        <Link className="text-link" to="/account/recover">
          Forgot your username or password?
        </Link>
        <Link
          className={entry ? "button secondary full" : "text-link"}
          to="/account/create"
        >
          {entry
            ? "Create a bowler account"
            : "Create an account or activate an existing profile"}{" "}
          <Icon />
        </Link>
      </div>
      <p className="small">
        Previously used email codes? Activate your profile once to choose a
        username and password.
      </p>
    </AuthLayout>
  );
}
