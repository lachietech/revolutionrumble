import { date } from "../utils.js";
import { Field } from "./Field.jsx";

export function TournamentSelect({
  tournaments = [],
  value,
  onChange,
  all = false,
}) {
  return (
    <Field label="Tournament">
      <select value={value} onChange={(e) => onChange(e.target.value)}>
        <option value="">
          {all ? "All tournaments" : "Choose a tournament"}
        </option>
        {tournaments.map((t) => (
          <option key={t._id} value={t._id}>
            {t.name} · {date(t.startDate || t.date)}
          </option>
        ))}
      </select>
    </Field>
  );
}
