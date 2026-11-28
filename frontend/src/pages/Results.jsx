import { useState } from "react";

import { useResource } from "../hooks/index.js";
import {
  Empty,
  Field,
  PageHeader,
  Resource,
  Search,
  TournamentSelect,
} from "../components/index.js";
import { number } from "../utils.js";

import { useTournamentSelection } from "../hooks/useTournamentSelection.js";

export function Results() {
  const { tournaments, id, select } = useTournamentSelection();
  const resource = useResource(id ? `/api/tournaments/${id}/results` : null);
  const [stageIndex, setStageIndex] = useState(0);
  const [query, setQuery] = useState("");
  const [squad, setSquad] = useState("");
  const stages = resource.data?.hasStages
    ? resource.data.stages
    : [{ stageName: "Leaderboard", players: resource.data?.players || [] }];
  const stage = stages?.[stageIndex] || stages?.[0];
  const players = (stage?.players || []).filter(
    (p) =>
      p.playerName.toLowerCase().includes(query.toLowerCase()) &&
      (!squad || p.squadIds?.includes(squad)),
  );
  return (
    <>
      <PageHeader title="Every frame counts.">
        Follow the standings, game scores, and tournament performances.
      </PageHeader>
      <Resource resource={tournaments}>
        <div className="toolbar">
          <TournamentSelect
            tournaments={tournaments.data}
            value={id}
            onChange={(value) => {
              select(value);
              setStageIndex(0);
              setSquad("");
            }}
          />
          {id && (
            <button className="button secondary" onClick={resource.reload}>
              Refresh results
            </button>
          )}
        </div>
      </Resource>
      {!id ? (
        <Empty title="The story is in the scores">
          Select a tournament to explore its results.
        </Empty>
      ) : (
        <Resource resource={resource}>
          <div className="toolbar">
            <div className="tabs" aria-label="Result stages">
              {stages?.map((stage, index) => (
                <button
                  key={index}
                  className={stageIndex === index ? "active" : ""}
                  onClick={() => setStageIndex(index)}
                >
                  {stage.stageName}
                </button>
              ))}
            </div>
            <Search value={query} onChange={setQuery} />
          </div>
          {resource.data?.tournament.squads?.length > 0 && (
            <Field label="Squad">
              <select value={squad} onChange={(e) => setSquad(e.target.value)}>
                <option value="">All squads</option>
                {resource.data.tournament.squads.map((s) => (
                  <option key={s._id} value={s._id}>
                    {s.name}
                  </option>
                ))}
              </select>
            </Field>
          )}
          {players.length ? (
            <div className="table-wrap">
              <table>
                <caption>
                  {resource.data?.tournament.name} · {stage.stageName}
                </caption>
                <thead>
                  <tr>
                    <th scope="col">Place</th>
                    <th scope="col">Bowler</th>
                    <th scope="col">Games</th>
                    <th scope="col">Scratch</th>
                    <th scope="col">Handicap</th>
                    <th scope="col">Bonus</th>
                    <th scope="col">Carry</th>
                    <th scope="col">Total</th>
                    <th scope="col">Average</th>
                    <th scope="col">High</th>
                  </tr>
                </thead>
                <tbody>
                  {players.map((player, index) => (
                    <tr key={`${player.playerName}-${index}`}>
                      <td>
                        <span className={`rank rank-${player.position}`}>
                          {player.position}
                        </span>
                      </td>
                      <th scope="row">
                        {player.playerName}
                        <details className="score-details">
                          <summary>Game breakdown</summary>
                          <div>
                            {player.scores?.map((score, i) => (
                              <span key={i} title={player.matchups?.[i]?.label}>
                                G{i + 1}: <b>{score}</b>
                                {player.bonusPins?.[i]
                                  ? ` (+${player.bonusPins[i]})`
                                  : ""}
                              </span>
                            ))}
                          </div>
                          {player.matchups?.map((match, i) => (
                            <small key={i}>{match.label}</small>
                          ))}
                        </details>
                      </th>
                      <td>{player.gamesPlayed}</td>
                      <td>{number(player.scratchTotal)}</td>
                      <td>{number(player.totalHandicap)}</td>
                      <td>{number(player.totalBonus)}</td>
                      <td>{number(player.carryover || 0)}</td>
                      <td className="accent strong">{number(player.total)}</td>
                      <td>{number(player.average)}</td>
                      <td>{number(player.high)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <Empty
              title={
                query || squad
                  ? "No matching scores"
                  : "The scores are still to come"
              }
            >
              {query || squad
                ? "Try clearing your filters."
                : "Results will appear once the tournament team records the first games."}
            </Empty>
          )}
        </Resource>
      )}
    </>
  );
}
