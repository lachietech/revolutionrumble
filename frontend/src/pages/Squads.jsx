import { useState } from "react";
import { Link } from "react-router-dom";
import { useResource } from "../hooks/index.js";
import {
  Badge,
  Empty,
  PageHeader,
  Resource,
  Search,
  TournamentSelect,
} from "../components/index.js";
import { date, number } from "../utils.js";

import { useTournamentSelection } from "../hooks/useTournamentSelection.js";

export function Squads() {
  const { tournaments, id, select } = useTournamentSelection();
  const resource = useResource(
    id ? `/api/tournaments/${id}/squads/list` : null,
  );
  const [query, setQuery] = useState("");
  return (
    <>
      <PageHeader title="Find your squad.">
        Check the line-up, see who’s bowling, and plan your tournament day.
      </PageHeader>
      <Resource resource={tournaments}>
        <div className="toolbar">
          <TournamentSelect
            tournaments={tournaments.data}
            value={id}
            onChange={select}
          />
          <Search value={query} onChange={setQuery} />
          {id && (
            <button className="button secondary" onClick={resource.reload}>
              Refresh lists
            </button>
          )}
        </div>
      </Resource>
      {!id ? (
        <Empty title="Who’s on the lanes?">
          Choose a tournament to see its squads and registered bowlers.
        </Empty>
      ) : (
        <Resource resource={resource}>
          {resource.data?.squads?.length ? (
            <div className="card-grid">
              {resource.data.squads.map((squad) => (
                <section className="panel" key={squad._id}>
                  <div className="section-heading">
                    <h2>{squad.name}</h2>
                    <Badge tone={squad.spotsRemaining > 0 ? "success" : ""}>
                      {Math.max(0, squad.spotsRemaining)} spots left
                    </Badge>
                  </div>
                  <p className="meta">
                    {date(squad.date)} · {squad.time}
                  </p>
                  <progress
                    value={squad.registered}
                    max={squad.capacity}
                    aria-label={`${squad.registered} of ${squad.capacity} places filled`}
                  />
                  <p className="small">
                    {squad.registered} / {squad.capacity} bowlers ·{" "}
                    {squad.isQualifying
                      ? "Qualifying"
                      : squad.stageName || "Finals"}
                  </p>
                  <ul className="bowler-list">
                    {squad.bowlers
                      .filter((b) =>
                        b.name.toLowerCase().includes(query.toLowerCase()),
                      )
                      .map((bowler, i) => (
                        <li key={`${bowler.name}-${i}`}>
                          <span>
                            {bowler.bowlerId ? (
                              <Link
                                to={`/player-stats?bowler=${bowler.bowlerId}`}
                              >
                                {bowler.name}
                              </Link>
                            ) : (
                              bowler.name
                            )}
                          </span>
                          <span className="muted">
                            {number(bowler.averageScore)} avg
                          </span>
                        </li>
                      ))}
                  </ul>
                  {!squad.bowlers.length && (
                    <p className="muted">Be the first on the list.</p>
                  )}
                </section>
              ))}
            </div>
          ) : (
            <Empty title="Squads haven’t been published yet">
              Check the event details for the latest information.
            </Empty>
          )}
        </Resource>
      )}
    </>
  );
}
