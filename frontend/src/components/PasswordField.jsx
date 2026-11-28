import { useState } from "react";
import { Field } from "./Field.jsx";

export function PasswordField({
  label = "Password",
  autoComplete = "current-password",
  ...props
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="password-field">
      <Field
        label={label}
        type={visible ? "text" : "password"}
        autoComplete={autoComplete}
        maxLength={128}
        required
        {...props}
      />
      <button
        type="button"
        className="password-toggle"
        aria-label={`${visible ? "Hide" : "Show"} ${label.toLowerCase()}`}
        aria-pressed={visible}
        onClick={() => setVisible((value) => !value)}
      >
        {visible ? "Hide" : "Show"}
      </button>
    </div>
  );
}
