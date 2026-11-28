import { useState } from "react";
import { Link } from "react-router-dom";
import { api } from "../api.js";
import { useAction, useResource } from "../hooks/index.js";
import {
  Badge,
  Confirm,
  Empty,
  Notice,
  PageHeader,
  Resource,
  Search,
} from "../components/index.js";
import { date, money, registrationState } from "../utils.js";

import { TournamentEditor } from "../components/tournaments/TournamentEditor.jsx";

export function AdminTournaments() {
  const resource = useResource("/api/tournaments");
  const action = useAction();
  const [query, setQuery] = useState("");
  const [editing, setEditing] = useState(null);
  const [deleting, setDeleting] = useState(null);
  const events = (resource.data || []).filter((t) =>
    `${t.name} ${t.location}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeader
        eyebrow="Tournament management"
        title="Set the stage."
        action={
          <button className="button" onClick={() => setEditing({})}>
            + New tournament
          </button>
        }
      >
        Plan events, build your formats, and open the lanes to your bowlers.
      </PageHeader>
      <Notice message={action.message} />
      <div className="toolbar">
        <Search
          value={query}
          onChange={setQuery}
          placeholder="Search tournaments…"
        />
        <span className="muted">{events.length} tournaments</span>
      </div>
      <Resource resource={resource}>
        {events.length ? (
          <div className="table-wrap">
            <table>
              <caption>Your tournaments</caption>
              <thead>
                <tr>
                  <th>Tournament</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Registration</th>
                  <th>Entry fee</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {events.map((t) => (
                  <tr key={t._id}>
                    <th scope="row">
                      {t.name}
                      <small className="block muted">{t.location}</small>
                    </th>
                    <td>{date(t.startDate || t.date)}</td>
                    <td>
                      <Badge tone={t.status === "ongoing" ? "live" : ""}>
                        {t.status}
                      </Badge>
                    </td>
                    <td>
                      <Badge tone={registrationState(t).open ? "success" : ""}>
                        {registrationState(t).label}
                      </Badge>
                    </td>
                    <td>{money(t.entryFee)}</td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="button small secondary"
                          onClick={() => setEditing(t)}
                        >
                          Edit
                        </button>
                        <Link
                          className="text-link"
                          to={`/admin/results?tournament=${t._id}`}
                        >
                          Scoring
                        </Link>
                        <button
                          className="text-link"
                          disabled={action.busy || t.status !== "upcoming"}
                          onClick={() =>
                            action.run(async () => {
                              await api(
                                `/api/tournaments/${t._id}/${registrationState(t).open ? "close" : "open"}-registration`,
                                { method: "POST" },
                              );
                              resource.reload();
                            }, "Registration availability updated.")
                          }
                        >
                          {registrationState(t).open
                            ? "Close entries"
                            : "Open entries"}
                        </button>
                        <button
                          className="text-link danger-text"
                          onClick={() => setDeleting(t)}
                        >
                          Delete
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <Empty
            title={query ? "No tournaments match" : "Build your next event"}
            action={
              !query && (
                <button className="button" onClick={() => setEditing({})}>
                  Create tournament
                </button>
              )
            }
          >
            {query
              ? "Try another name or venue."
              : "Create a tournament, add your squads, and get ready to rumble."}
          </Empty>
        )}
      </Resource>
      {editing && (
        <TournamentEditor
          tournament={editing}
          onClose={() => setEditing(null)}
          onSaved={() => {
            setEditing(null);
            resource.reload();
            action.setMessage({ type: "success", text: "Tournament saved." });
          }}
        />
      )}{" "}
      {deleting && (
        <Confirm
          title="Delete this tournament?"
          busy={action.busy}
          onClose={() => setDeleting(null)}
          onConfirm={() =>
            action.run(async () => {
              await api(`/api/tournaments/${deleting._id}`, {
                method: "DELETE",
              });
              setDeleting(null);
              resource.reload();
            }, "Tournament deleted.")
          }
        >
          <span>Delete {deleting.name}? This action cannot be undone.</span>
          <Notice message={action.message} />
        </Confirm>
      )}
    </>
  );
}
