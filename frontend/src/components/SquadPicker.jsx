import { Badge } from "./Badge.jsx";
import { date } from "../utils.js";

export function SquadPicker({
  squads = [],
  selected,
  onChange,
  existing = [],
  disabled = false,
}) {
  return (
    <div className="squad-options">
      {squads.map((squad) => {
        const full = squad.available <= 0 && !existing.includes(squad._id);
        return (
          <label
            key={squad._id}
            className={`squad-option ${selected.includes(squad._id) ? "selected" : ""}`}
          >
            <input
              type="checkbox"
              checked={selected.includes(squad._id)}
              disabled={disabled || (full && !selected.includes(squad._id))}
              onChange={(event) =>
                onChange(
                  event.target.checked
                    ? [...selected, squad._id]
                    : selected.filter((id) => id !== squad._id),
                )
              }
            />
            <span>
              <strong>{squad.name}</strong>
              <small>
                {date(squad.date)} · {squad.time}
              </small>
            </span>
            <Badge tone={full ? "" : "success"}>
              {full
                ? "Full"
                : `${Math.max(0, squad.available ?? squad.capacity)} available`}
            </Badge>
          </label>
        );
      })}
    </div>
  );
}
