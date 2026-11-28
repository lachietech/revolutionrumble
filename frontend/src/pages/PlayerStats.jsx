import { useState } from "react";
import { useSearchParams } from "react-router-dom";
import { useResource } from "../hooks/index.js";
import {
  Empty,
  Field,
  Icon,
  PageHeader,
  Resource,
  Search,
} from "../components/index.js";
import { number } from "../utils.js";

export function PlayerStats() {
  const resource = useResource("/api/bowlers");
  const [query, setQuery] = useState("");
  const [sort, setSort] = useState("tournamentAverage");
  const [params, setParams] = useSearchParams();
  const selectedId = params.get("bowler");
  const profile = useResource(selectedId ? `/api/bowlers/${selectedId}` : null);
  const bowlers = (resource.data || [])
    .filter(
      (b) =>
        b.playerName &&
        `${b.playerName} ${b.nickname || ""}`
          .toLowerCase()
          .includes(query.toLowerCase()),
    )
    .sort((a, b) =>
      sort === "playerName"
        ? a.playerName.localeCompare(b.playerName)
        : (b[sort] ?? -1) - (a[sort] ?? -1),
    );
  return (
    <>
      <PageHeader title="Know the competition.">
        Personal bests, tour averages, and the bowlers raising the bar.
      </PageHeader>
      {selectedId && (
        <Resource resource={profile}>
          {profile.data && (
            <section className="panel profile-summary">
              <button
                className="icon-button"
                aria-label="Close player profile"
                onClick={() => setParams({})}
              >
                <Icon name="close" />
              </button>
              <p className="eyebrow">Bowler profile</p>
              <h2>{profile.data.playerName}</h2>
              <p>
                {profile.data.nickname}
                {profile.data.homeCenter ? ` · ${profile.data.homeCenter}` : ""}
              </p>
              <p>{profile.data.bio}</p>
              <div className="metric-grid">
                {[
                  ["Tournament average", profile.data.tournamentAverage],
                  ["High game", profile.data.highGame],
                  ["High series", profile.data.highSeries],
                ].map(([label, value]) => (
                  <div key={label}>
                    <strong>{number(value)}</strong>
                    <span>{label}</span>
                  </div>
                ))}
              </div>
            </section>
          )}
        </Resource>
      )}
      <div className="toolbar">
        <Search value={query} onChange={setQuery} />
        <Field label="Sort by">
          <select value={sort} onChange={(e) => setSort(e.target.value)}>
            <option value="tournamentAverage">Tournament average</option>
            <option value="highGame">High game</option>
            <option value="highSeries">High series</option>
            <option value="playerName">Name A–Z</option>
          </select>
        </Field>
      </div>
      <Resource resource={resource}>
        {bowlers.length ? (
          <div className="table-wrap">
            <table>
              <caption>{bowlers.length} bowlers · tour statistics</caption>
              <thead>
                <tr>
                  <th>#</th>
                  <th>Bowler</th>
                  <th>Tour average</th>
                  <th>Current average</th>
                  <th>High game</th>
                  <th>High series</th>
                  <th>Entries</th>
                </tr>
              </thead>
              <tbody>
                {bowlers.map((bowler, index) => (
                  <tr key={bowler._id}>
                    <td>
                      <span className={`rank rank-${index + 1}`}>
                        {index + 1}
                      </span>
                    </td>
                    <th scope="row">
                      <button
                        className="text-link"
                        onClick={() => {
                          setParams({ bowler: bowler._id });
                          window.scrollTo({ top: 0, behavior: "smooth" });
                        }}
                      >
                        {bowler.playerName}
                      </button>
                      {bowler.nickname && (
                        <small className="block muted">{bowler.nickname}</small>
                      )}
                    </th>
                    <td className="accent strong">
                      {number(bowler.tournamentAverage)}
                    </td>
                    <td>{number(bowler.currentAverage)}</td>
                    <td>{number(bowler.highGame)}</td>
                    <td>{number(bowler.highSeries)}</td>
                    <td>{bowler.tournamentsEntered?.length || 0}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={
              query ? "No bowlers found" : "The leaderboard starts with you"
            }
          >
            {query
              ? "Try searching for a different name."
              : "Bowler statistics will appear as players join the tour."}
          </Empty>
        )}
      </Resource>
    </>
  );
}
