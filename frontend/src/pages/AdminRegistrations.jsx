import { useState } from "react";

import { api } from "../api.js";
import { useAction, useResource } from "../hooks/index.js";
import {
  Confirm,
  Dialog,
  Empty,
  Field,
  Notice,
  PageHeader,
  Resource,
  Search,
  TournamentSelect,
} from "../components/index.js";
import { exportCsv, idOf } from "../utils.js";
import { useTournamentSelection } from "../hooks/useTournamentSelection.js";

export function AdminRegistrations() {
  const { tournaments, id, select } = useTournamentSelection();
  const resource = useResource(
    `/api/registrations${id ? `?tournamentId=${id}` : ""}`,
  );
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("");
  const [payment, setPayment] = useState("");
  const [deleting, setDeleting] = useState(null);
  const [notes, setNotes] = useState(null);
  const action = useAction();
  const rows = (resource.data || []).filter(
    (r) =>
      `${r.playerName} ${r.email}`
        .toLowerCase()
        .includes(query.toLowerCase()) &&
      (!status || status === r.status) &&
      (!payment || payment === r.paymentStatus),
  );
  const eventFor = (row) =>
    tournaments.data?.find((t) => t._id === idOf(row.tournament)) ||
    row.tournament;
  const squadNames = (row) =>
    (eventFor(row)?.squads || [])
      .filter((s) => row.assignedSquads?.map(idOf).includes(s._id))
      .map((s) => s.name)
      .join(", ");
  const update = (row, path, body) =>
    action.run(async () => {
      await api(`/api/registrations/${row._id}${path}`, {
        method: "PUT",
        body,
      });
      resource.reload();
    }, "Registration updated.");
  return (
    <>
      <PageHeader
        eyebrow="Registration management"
        title="Look after your field."
        action={
          <button
            className="button secondary"
            disabled={!rows.length}
            onClick={() =>
              exportCsv(
                "rumble-registrations.csv",
                [
                  "Name",
                  "Email",
                  "Phone",
                  "Tournament",
                  "Squads",
                  "Average",
                  "Status",
                  "Payment",
                  "Notes",
                ],
                rows.map((r) => [
                  r.playerName,
                  r.email,
                  r.phone,
                  eventFor(r)?.name,
                  squadNames(r),
                  r.averageScore,
                  r.status,
                  r.paymentStatus,
                  r.notes,
                ]),
              )
            }
          >
            Export CSV
          </button>
        }
      >
        Track entries, confirm payments, and keep everyone ready to bowl.
      </PageHeader>
      <Notice message={action.message} />
      <Resource resource={tournaments}>
        <div className="toolbar">
          <TournamentSelect
            tournaments={tournaments.data}
            value={id}
            onChange={select}
            all
          />
          <Search
            value={query}
            onChange={setQuery}
            placeholder="Search name or email…"
          />
          <Field label="Entry status">
            <select value={status} onChange={(e) => setStatus(e.target.value)}>
              <option value="">All statuses</option>
              {["pending", "confirmed", "waitlist", "cancelled"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
          <Field label="Payment">
            <select
              value={payment}
              onChange={(e) => setPayment(e.target.value)}
            >
              <option value="">All payments</option>
              {["unpaid", "deposit", "paid"].map((v) => (
                <option key={v}>{v}</option>
              ))}
            </select>
          </Field>
        </div>
      </Resource>
      <Resource resource={resource}>
        {rows.length ? (
          <div className="table-wrap">
            <table>
              <caption>{rows.length} registrations</caption>
              <thead>
                <tr>
                  <th>Bowler</th>
                  <th>Tournament / squads</th>
                  <th>Average</th>
                  <th>Entry status</th>
                  <th>Payment</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {rows.map((row) => (
                  <tr key={row._id}>
                    <th scope="row">
                      {row.playerName}
                      <small className="block muted">{row.email}</small>
                      <small className="block muted">{row.phone}</small>
                    </th>
                    <td>
                      {eventFor(row)?.name}
                      <small className="block muted">
                        {squadNames(row) || "No squads assigned"}
                      </small>
                    </td>
                    <td>{row.averageScore ?? "—"}</td>
                    <td>
                      <select
                        aria-label={`Entry status for ${row.playerName}`}
                        value={row.status}
                        disabled={action.busy}
                        onChange={(e) =>
                          update(row, "", { status: e.target.value })
                        }
                      >
                        {["pending", "confirmed", "waitlist", "cancelled"].map(
                          (v) => (
                            <option key={v}>{v}</option>
                          ),
                        )}
                      </select>
                    </td>
                    <td>
                      <select
                        aria-label={`Payment for ${row.playerName}`}
                        value={row.paymentStatus || "unpaid"}
                        disabled={action.busy}
                        onChange={(e) =>
                          update(row, "/payment-status", {
                            paymentStatus: e.target.value,
                          })
                        }
                      >
                        {["unpaid", "deposit", "paid"].map((v) => (
                          <option key={v}>{v}</option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <div className="row-actions">
                        <button
                          className="text-link"
                          onClick={() =>
                            setNotes({
                              id: row._id,
                              name: row.playerName,
                              text: row.notes || "",
                            })
                          }
                        >
                          Notes
                        </button>
                        <button
                          className="text-link danger-text"
                          onClick={() => setDeleting(row)}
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
          <Empty title="No registrations found">
            Entries matching your filters will appear here.
          </Empty>
        )}
      </Resource>
      {deleting && (
        <Confirm
          title="Delete this registration?"
          busy={action.busy}
          onClose={() => setDeleting(null)}
          onConfirm={() =>
            action.run(async () => {
              await api(`/api/registrations/${deleting._id}`, {
                method: "DELETE",
              });
              setDeleting(null);
              resource.reload();
            }, "Registration deleted.")
          }
        >
          <span>
            This permanently removes the entry for {deleting.playerName},
            including its recorded scores.
          </span>
          <Notice message={action.message} />
        </Confirm>
      )}
      {notes && (
        <Dialog title={`Notes · ${notes.name}`} onClose={() => setNotes(null)}>
          <Notice message={action.message} />
          <Field label="Registration notes">
            <textarea
              rows="5"
              maxLength="500"
              value={notes.text}
              onChange={(e) => setNotes({ ...notes, text: e.target.value })}
            />
          </Field>
          <button
            className="button"
            disabled={action.busy}
            onClick={() =>
              action.run(async () => {
                await api(`/api/registrations/${notes.id}`, {
                  method: "PUT",
                  body: { notes: notes.text },
                });
                setNotes(null);
                resource.reload();
              }, "Notes saved.")
            }
          >
            Save notes
          </button>
        </Dialog>
      )}
    </>
  );
}
