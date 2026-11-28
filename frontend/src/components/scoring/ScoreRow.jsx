import { useRef, useState } from "react";
import { api } from "../../api.js";
import { useAction } from "../../hooks/index.js";
import { Notice } from "../index.js";
import { number } from "../../utils.js";

import {
  getHandicapPerGame,
  includesPinfall,
} from "../../../../backend/shared/scoring.js";

export function ScoreRow({
  registration,
  tournament,
  stage,
  stageIndex,
  games,
  matchups = [],
  onDirty,
  onSaved,
}) {
  const existing = registration.stageScores?.find(
    (s) => s.stageIndex === stageIndex,
  );
  const [scores, setScores] = useState(() =>
    Array.from({ length: games }, (_, i) => existing?.scores?.[i] ?? ""),
  );
  const [bonuses, setBonuses] = useState(() =>
    Array.from({ length: games }, (_, i) => existing?.bonusPins?.[i] ?? 0),
  );
  const [dirty, setDirty] = useState(false);
  const action = useAction();
  const ref = useRef(null);
  const format = tournament.format || {};
  const handicap = getHandicapPerGame(tournament, registration);
  const matchSettings = stage.matchPlaySettings ||
    format.matchPlay || {
      pointsForWin: 30,
      pointsForTie: 15,
      pointsForLoss: 0,
    };
  const isMatch =
    stage.type !== "qualifying" ||
    (format.scoringMethod && format.scoringMethod !== "total-pinfall");
  const played = scores.filter((s) => s !== "");
  const scratch = played.reduce((sum, score) => sum + Number(score), 0);
  const bonusTotal = scores.reduce(
    (sum, score, i) => sum + (score === "" ? 0 : Number(bonuses[i])),
    0,
  );
  const total =
    (includesPinfall(tournament, stageIndex)
      ? scratch + handicap * played.length
      : 0) +
    bonusTotal +
    (existing?.carryover || 0);
  const mark = () => {
    setDirty(true);
    onDirty(true);
    action.setMessage(null);
  };
  async function save() {
    const invalid = [...ref.current.querySelectorAll("input")].find(
      (input) => !input.checkValidity(),
    );
    if (invalid) {
      invalid.reportValidity();
      return;
    }
    await action.run(async () => {
      const last = scores.findLastIndex((score) => score !== "");
      if (scores.slice(0, last + 1).some((score) => score === ""))
        throw new Error(
          "Fill earlier games before saving a later game. Blank games cannot shift score positions.",
        );
      const result = await api(`/api/registrations/${registration._id}`, {
        method: "PUT",
        body: {
          stageScores: {
            stageIndex,
            scores: scores.slice(0, last + 1).map(Number),
            bonusPins: bonuses.slice(0, last + 1).map(Number),
            handicap,
          },
        },
      });
      setDirty(false);
      onDirty(false);
      onSaved(result);
    }, "Saved");
  }
  return (
    <tr ref={ref} className={dirty ? "is-dirty" : ""}>
      <th scope="row">
        {registration.playerName}
        {handicap > 0 && (
          <small className="block muted">+{handicap} per game</small>
        )}
        {existing?.carryover > 0 && (
          <small className="block muted">Carry: {existing.carryover}</small>
        )}
      </th>
      {scores.map((score, index) => (
        <td key={index}>
          {matchups[index] && (
            <small className="opponent" title={matchups[index].label}>
              {matchups[index].opponentName}
            </small>
          )}
          <input
            className="score-input"
            type="number"
            min="0"
            max="300"
            step="1"
            placeholder="—"
            aria-label={`${registration.playerName} game ${index + 1}`}
            value={score}
            disabled={action.busy}
            onChange={(e) => {
              const next = [...scores];
              next[index] = e.target.value;
              setScores(next);
              mark();
            }}
          />
          {isMatch && (
            <select
              className="bonus-input"
              aria-label={`${registration.playerName} game ${index + 1} bonus`}
              value={bonuses[index]}
              disabled={action.busy}
              onChange={(e) => {
                const next = [...bonuses];
                next[index] = Number(e.target.value);
                setBonuses(next);
                mark();
              }}
            >
              {[
                ...new Set([
                  0,
                  matchSettings.pointsForWin ?? 30,
                  matchSettings.pointsForTie ?? 15,
                  matchSettings.pointsForLoss ?? 0,
                  bonuses[index],
                ]),
              ].map((value) => (
                <option key={value} value={value}>
                  {value === 0
                    ? "No bonus"
                    : value === matchSettings.pointsForWin
                      ? `Win +${value}`
                      : value === matchSettings.pointsForTie
                        ? `Tie +${value}`
                        : `+${value}`}
                </option>
              ))}
            </select>
          )}
        </td>
      ))}
      <td className="accent strong">{number(total)}</td>
      <td>{played.length ? (scratch / played.length).toFixed(1) : "—"}</td>
      <td>
        <button
          className="button small"
          disabled={!dirty || action.busy}
          onClick={save}
        >
          {action.busy ? "Saving…" : "Save"}
        </button>
        {dirty && (
          <button
            className="text-link small"
            onClick={() => {
              setScores(
                Array.from(
                  { length: games },
                  (_, i) => existing?.scores?.[i] ?? "",
                ),
              );
              setBonuses(
                Array.from(
                  { length: games },
                  (_, i) => existing?.bonusPins?.[i] ?? 0,
                ),
              );
              setDirty(false);
              onDirty(false);
            }}
          >
            Reset
          </button>
        )}
        <Notice message={action.message} />
      </td>
    </tr>
  );
}
