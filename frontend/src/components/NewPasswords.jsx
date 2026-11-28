import { PasswordField } from "./PasswordField.jsx";

export function NewPasswords({ password, setPassword, confirm, setConfirm }) {
  return (
    <>
      <PasswordField
        label="New password"
        name="new-password"
        autoComplete="new-password"
        minLength={15}
        hint="Use 15–128 characters. A long, unique passphrase works well; spaces are welcome."
        value={password}
        onChange={(event) => setPassword(event.target.value)}
      />
      <PasswordField
        label="Confirm new password"
        name="confirm-password"
        autoComplete="new-password"
        minLength={15}
        value={confirm}
        onChange={(event) => setConfirm(event.target.value)}
      />
    </>
  );
}
