import { useState } from "react";

import { useResource } from "../hooks/index.js";
import {
  Empty,
  EventCard,
  PageHeader,
  Resource,
  Search,
} from "../components/index.js";

export function Events() {
  const resource = useResource("/api/tournaments");
  const [query, setQuery] = useState("");
  const [status, setStatus] = useState("all");
  const events = (resource.data || []).filter(
    (t) =>
      (status === "all" || t.status === status) &&
      `${t.name} ${t.location}`.toLowerCase().includes(query.toLowerCase()),
  );
  return (
    <>
      <PageHeader title="Find your next challenge.">
        The venues, the formats, the competition. Your tour starts here.
      </PageHeader>
      <div className="toolbar">
        <div className="tabs" aria-label="Filter events">
          {["all", "upcoming", "ongoing", "completed"].map((value) => (
            <button
              key={value}
              aria-pressed={status === value}
              className={status === value ? "active" : ""}
              onClick={() => setStatus(value)}
            >
              {value === "ongoing" ? "Live now" : value}
            </button>
          ))}
        </div>
        <Search
          value={query}
          onChange={setQuery}
          placeholder="Search events or venues…"
        />
      </div>
      <Resource resource={resource}>
        {events.length ? (
          <div className="card-grid">
            {events.map((event) => (
              <EventCard key={event._id} event={event} />
            ))}
          </div>
        ) : (
          <Empty title="No events found">
            Try another filter, or check back for new tournament announcements.
          </Empty>
        )}
      </Resource>
    </>
  );
}
