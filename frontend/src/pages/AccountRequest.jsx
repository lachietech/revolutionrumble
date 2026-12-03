import { PortalAdminRedirect } from "../components/PortalAdminRedirect.jsx";
import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { api } from "../api.js";
import { useAction } from "../hooks/index.js";
import { Field, Icon, Notice } from "../components/index.js";

import { AuthLayout } from "../layouts/AuthLayout.jsx";

export function AccountRequest({ setup = false }) {
  const [search] = useSearchParams();
  const admin = !setup && search.get("role") === "admin";
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const action = useAction();
  async function submit(event) {
    event.preventDefault();
    await action.run(async () => {
      const response = await api(
        setup ? "/api/auth/setup/request" : "/api/auth/recovery/request",
        {
          method: "POST",
          body: {
            email,
            ...(!setup ? { role: "bowler" } : {}),
          },
        },
      );
      setSent(true);
      action.setMessage({ type: "success", text: response.message });
    });
  }
  if (admin) return <PortalAdminRedirect />;
  return (
    <AuthLayout
      title={setup ? "Make it your account." : "Get back to your account."}
      description={
        setup
          ? "Use the email from your tournament entries, or enter your email to create a new Bowler Hub account. We’ll send a link to verify ownership and choose your username and password."
          : "Enter your account email. If eligible, we’ll send a password reset link and your username."
      }
    >
      <Notice message={action.message} />
      <form onSubmit={submit}>
        <fieldset disabled={action.busy}>
          <legend className="sr-only">
            {setup ? "Account setup" : "Account recovery"}
          </legend>
          <Field
            label="Email address"
            type="email"
            name="email"
            autoComplete="email"
            maxLength={254}
            required
            value={email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <button className="button full">
            {action.busy
              ? "Please wait…"
              : sent
                ? "Request another link"
                : setup
                  ? "Send setup link"
                  : "Send reset link"}{" "}
            <Icon />
          </button>
        </fieldset>
      </form>
      {sent && (
        <p className="small">
          Check your inbox and spam folder. Links expire after 30 minutes; use
          the most recent email.
        </p>
      )}
      <Link className="text-link" to="/bowler-hub">
        Back to sign in
      </Link>
      {setup && (
        <p className="small">
          Already have a username? Sign in or use password recovery instead.
        </p>
      )}
    </AuthLayout>
  );
}
