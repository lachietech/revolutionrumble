import { Check, Field } from "../index.js";

export function StageOptions({ stage, onChange }) {
  const config = (key, value) =>
    onChange({ stageConfig: { ...stage.stageConfig, [key]: value } });
  const match = (key, value) =>
    onChange({
      matchPlaySettings: { ...stage.matchPlaySettings, [key]: value },
    });
  const configFields = {
    qualifying: [
      ["qualifyingSpots", "Qualifying spots"],
      ["scoresToCount", "Squad scores to count"],
    ],
    round_robin: [["positionRoundInterval", "Position round interval"]],
    tri_matchplay: [["triRounds", "Tri-matchplay rounds"]],
    elimination: [
      ["bracketSize", "Bracket size"],
      ["rounds", "Elimination rounds"],
    ],
    stepladder: [["finalists", "Finalists"]],
  };
  return (
    <>
      <div className="form-grid">
        {configFields[stage.type]?.map(([key, label]) => (
          <Field
            key={key}
            label={label}
            type="number"
            min="0"
            value={stage.stageConfig?.[key] ?? ""}
            onChange={(e) =>
              config(key, e.target.value === "" ? null : Number(e.target.value))
            }
          />
        ))}
      </div>
      {stage.type !== "qualifying" && (
        <>
          <div className="form-grid">
            {[
              ["pointsForWin", "Win / high score", 30],
              ["pointsForTie", "Tie / middle score", 15],
              ["pointsForLoss", "Loss / low score", 0],
            ].map(([key, label, fallback]) => (
              <Field
                key={key}
                label={label}
                type="number"
                min="0"
                max="100"
                value={stage.matchPlaySettings?.[key] ?? fallback}
                onChange={(e) => match(key, Number(e.target.value))}
              />
            ))}
            <Field label="Match format">
              <select
                value={stage.matchPlaySettings?.matchFormat || "single-game"}
                onChange={(e) => match("matchFormat", e.target.value)}
              >
                {[
                  "single-game",
                  "best-of-3",
                  "best-of-5",
                  "total-pinfall-2",
                  "total-pinfall-3",
                ].map((v) => (
                  <option key={v}>{v}</option>
                ))}
              </select>
            </Field>
          </div>
          <Check
            label="Include pinfall in matchplay standings"
            checked={stage.matchPlaySettings?.includePinfall ?? true}
            onChange={(e) => match("includePinfall", e.target.checked)}
          />
        </>
      )}
      {stage.type === "elimination" && (
        <Field label="Elimination style">
          <select
            value={stage.stageConfig?.eliminationStyle || "single"}
            onChange={(e) => config("eliminationStyle", e.target.value)}
          >
            <option value="single">Single elimination</option>
            <option value="double">Double elimination</option>
          </select>
        </Field>
      )}
      {stage.type === "stepladder" && (
        <Field
          label="Seeding notes"
          value={stage.stageConfig?.seedingNote || ""}
          onChange={(e) => config("seedingNote", e.target.value)}
        />
      )}
    </>
  );
}
