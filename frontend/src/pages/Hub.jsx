import { ProfileForm } from "../components/bowler/ProfileForm.jsx";
import { SquadEditor } from "../components/bowler/SquadEditor.jsx";
import { useState } from "react";
import { Link } from "react-router-dom";
import { api, resetCsrf } from "../api.js";
import { useAction, useResource } from "../hooks/index.js";
import {
  Badge,
  Confirm,
  Empty,
  Icon,
  Notice,
  PageHeader,
  Resource,
} from "../components/index.js";
import { date, number } from "../utils.js";

import { Login } from "./Login.jsx";

export function Hub() {
  const session = useResource("/api/bowlers/session");
  return (
    <Resource resource={session}>
      {session.data?.authenticated ? (
        <Dashboard
          key={session.data.bowlerId}
          bowlerId={session.data.bowlerId}
          onLogout={session.reload}
        />
      ) : (
        <Login onSuccess={session.reload} />
      )}
    </Resource>
  );
}

function Dashboard({ bowlerId, onLogout }) {
  const profile = useResource(`/api/bowlers/${bowlerId}`);
  const registrations = useResource("/api/bowlers/my/registrations");
  const history = useResource(`/api/bowlers/${bowlerId}/history`);
  const action = useAction();
  const [tab, setTab] = useState("entries");
  const [editing, setEditing] = useState(null);
  const [cancelling, setCancelling] = useState(null);
  return (
    <>
      <PageHeader
        eyebrow="Bowler Hub"
        title={`Welcome back${profile.data?.playerName ? `, ${profile.data.playerName.split(" ")[0]}` : ""}.`}
        action={
          <button
            className="button secondary"
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await api("/api/auth/logout", { method: "POST" });
                resetCsrf();
                onLogout();
              })
            }
          >
            Sign out
          </button>
        }
      >
        Your tour, all in one place.
      </PageHeader>
      <Link className="text-link" to="/account/security">
        Account security <Icon />
      </Link>
      <Notice message={action.message} />
      <Resource resource={profile}>
        {profile.data && (
          <div className="metric-grid panel">
            {[
              ["Tour average", profile.data.tournamentAverage],
              ["High game", profile.data.highGame],
              ["High series", profile.data.highSeries],
              ["Tournament entries", registrations.data?.length],
            ].map(([label, value]) => (
              <div key={label}>
                <strong>{number(value)}</strong>
                <span>{label}</span>
              </div>
            ))}
          </div>
        )}
      </Resource>
      <div className="toolbar">
        <div className="tabs">
          {["entries", "profile", "history"].map((value) => (
            <button
              key={value}
              onClick={() => setTab(value)}
              className={tab === value ? "active" : ""}
            >
              {value === "entries"
                ? "My entries"
                : value === "profile"
                  ? "My profile"
                  : "Tournament history"}
            </button>
          ))}
        </div>
        <Link className="text-link" to="/events">
          Find your next event <Icon />
        </Link>
      </div>
      {tab === "profile" && (
        <Resource resource={profile}>
          {profile.data && (
            <ProfileForm
              key={profile.data.updatedAt}
              profile={profile.data}
              onSaved={() => {
                profile.reload();
                action.setMessage({
                  type: "success",
                  text: "Your profile has been updated.",
                });
              }}
            />
          )}
        </Resource>
      )}
      {tab === "entries" && (
        <Resource resource={registrations}>
          {registrations.data?.length ? (
            <div className="card-grid">
              {registrations.data.map((reg) => (
                <article className="panel" key={reg._id}>
                  <div className="section-heading">
                    <Badge tone={reg.status === "confirmed" ? "success" : ""}>
                      {reg.status}
                    </Badge>
                    <Badge>{reg.paymentStatus}</Badge>
                  </div>
                  <h2>{reg.tournament?.name || "Tournament unavailable"}</h2>
                  <p>
                    {date(reg.tournament?.startDate || reg.tournament?.date)} ·{" "}
                    {reg.tournament?.location}
                  </p>
                  <ul className="summary-list">
                    {reg.assignedSquads?.map((s) => (
                      <li key={s._id}>
                        <Icon name="calendar" />
                        {s.name} · {s.time}
                      </li>
                    ))}
                  </ul>
                  {reg.tournament?.status === "upcoming" &&
                    reg.status !== "cancelled" && (
                      <div className="actions">
                        <button
                          className="button secondary"
                          onClick={() => setEditing(reg)}
                        >
                          Change squads
                        </button>
                        <button
                          className="text-link danger-text"
                          onClick={() => setCancelling(reg)}
                        >
                          Cancel entry
                        </button>
                      </div>
                    )}
                  <Link
                    className="text-link"
                    to={`/results?tournament=${reg.tournament?._id}`}
                  >
                    View results <Icon />
                  </Link>
                </article>
              ))}
            </div>
          ) : (
            <Empty
              title="Your next chapter starts on the lanes"
              action={
                <Link className="button" to="/events">
                  Explore events <Icon />
                </Link>
              }
            >
              Your tournament entries will appear here.
            </Empty>
          )}
        </Resource>
      )}
      {tab === "history" && (
        <Resource resource={history}>
          {history.data?.results?.length ? (
            <div className="table-wrap">
              <table>
                <caption>Your tournament history</caption>
                <thead>
                  <tr>
                    <th>Tournament</th>
                    <th>Place</th>
                    <th>Games</th>
                    <th>Total pins</th>
                    <th>Average</th>
                    <th>High game</th>
                  </tr>
                </thead>
                <tbody>
                  {history.data.results.map((result) => (
                    <tr key={result._id}>
                      <th scope="row">{result.tournament?.name}</th>
                      <td>{number(result.finalPosition)}</td>
                      <td>{number(result.totalGames)}</td>
                      <td>{number(result.totalPins)}</td>
                      <td>{number(result.tournamentAverage)}</td>
                      <td>{number(result.highGame)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="panel">
              <h2>Your results journey</h2>
              <p>
                Published tournament records will appear here. For current stage
                scores, open the results for an event below.
              </p>
              {registrations.data?.map((reg) => (
                <p key={reg._id}>
                  <Link
                    className="text-link"
                    to={`/results?tournament=${reg.tournament?._id}`}
                  >
                    {reg.tournament?.name} <Icon />
                  </Link>
                </p>
              ))}
            </div>
          )}
        </Resource>
      )}
      {editing && (
        <SquadEditor
          registration={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            registrations.reload();
          }}
        />
      )}{" "}
      {cancelling && (
        <Confirm
          title="Cancel this entry?"
          onClose={() => setCancelling(null)}
          busy={action.busy}
          onConfirm={() =>
            action.run(async () => {
              await api(`/api/registrations/${cancelling._id}/cancel`, {
                method: "DELETE",
              });
              setCancelling(null);
              registrations.reload();
            }, "Your registration has been cancelled.")
          }
        >
          <span>
            You’ll give up your place in {cancelling.tournament?.name}. Contact
            the tournament team about any payment already made.
          </span>
          <Notice message={action.message} />
        </Confirm>
      )}
    </>
  );
}
