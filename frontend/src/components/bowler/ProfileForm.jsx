import { useState } from "react";

import { api } from "../../api.js";
import { useAction } from "../../hooks/index.js";
import { Field, Notice } from "../index.js";

export function ProfileForm({ profile, onSaved }) {
  const [form, setForm] = useState(profile);
  const action = useAction();
  const set = (key) => (event) =>
    setForm({ ...form, [key]: event.target.value });
  async function save(event) {
    event.preventDefault();
    await action.run(async () => {
      const body = Object.fromEntries(
        ["playerName", "nickname", "hand", "bio", "homeCenter", "gender"].map(
          (key) => [key, form[key] || ""],
        ),
      );
      for (const key of [
        "yearsExperience",
        "currentAverage",
        "highGame",
        "highSeries",
      ])
        if (form[key] !== "" && form[key] != null)
          body[key] = Number(form[key]);
      await api(`/api/bowlers/${profile._id}`, { method: "PUT", body });
      onSaved();
    }, "Your profile has been updated.");
  }
  return (
    <form className="panel" onSubmit={save}>
      <h2>Make it yours.</h2>
      <p>
        Your name, nickname, bio, and bowling statistics appear on your public
        profile.
      </p>
      <Notice message={action.message} />
      <fieldset disabled={action.busy}>
        <legend className="sr-only">Edit bowler profile</legend>
        <div className="form-grid">
          {[
            ["playerName", "Full name"],
            ["nickname", "Nickname"],
            ["homeCenter", "Home centre"],
          ].map(([key, label]) => (
            <Field
              key={key}
              label={label}
              required={key === "playerName"}
              maxLength={100}
              value={form[key] || ""}
              onChange={set(key)}
            />
          ))}
          <Field label="Bowling hand">
            <select value={form.hand || ""} onChange={set("hand")}>
              <option value="">Select hand</option>
              <option value="right">Right</option>
              <option value="left">Left</option>
              <option value="both">Both</option>
            </select>
          </Field>
          {[
            ["yearsExperience", "Years bowling", 100],
            ["currentAverage", "Current average", 300],
            ["highGame", "High game", 300],
            ["highSeries", "High series (3 games)", 900],
          ].map(([key, label, max]) => (
            <Field
              key={key}
              label={label}
              type="number"
              min="0"
              max={max}
              step="1"
              value={form[key] ?? ""}
              onChange={set(key)}
            />
          ))}
          <Field label="Division">
            <select value={form.gender || ""} onChange={set("gender")}>
              <option value="">Select division</option>
              <option value="male">Male</option>
              <option value="female">Female</option>
            </select>
          </Field>
          <Field label="About you">
            <textarea
              maxLength="500"
              rows="4"
              value={form.bio || ""}
              onChange={set("bio")}
            />
          </Field>
        </div>
        <button className="button">
          {action.busy ? "Saving…" : "Save profile"}
        </button>
      </fieldset>
    </form>
  );
}
