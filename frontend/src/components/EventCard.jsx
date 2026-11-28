import { Link } from "react-router-dom";
import { date, money, registrationState } from "../utils.js";
import { Icon } from "./Icon.jsx";
import { Badge } from "./Badge.jsx";

export function EventCard({ event }) {
  const registration = registrationState(event);
  return (
    <article className="event-card">
      <div className="event-art">
        <span className="event-monogram" aria-hidden="true">
          RR
        </span>
        <Badge tone={event.status === "ongoing" ? "live" : ""}>
          {event.status === "ongoing" ? "Live on the lanes" : event.status}
        </Badge>
        <span className="event-location">{event.location}</span>
      </div>
      <div className="event-content">
        <p className="meta">
          <Icon name="calendar" />
          {date(event.startDate || event.date)}
        </p>
        <h3>{event.name}</h3>
        <p className="event-description">
          {event.description ||
            "Step up to the lanes and be part of the Revolution Rumble tour."}
        </p>
        <div className="event-details">
          <span>
            {money(event.entryFee)} <small>entry</small>
          </span>
          <span>
            {event.format?.useHandicap ? "Handicap" : "Scratch"} format
          </span>
        </div>
        <div className="event-actions">
          <Link
            className="button"
            to={
              registration.open
                ? `/register?tournament=${event._id}`
                : `/results?tournament=${event._id}`
            }
          >
            {registration.open ? "Enter tournament" : "View results"}
            <Icon />
          </Link>
          <Link className="text-link" to={`/events/${event._id}`}>
            Details
          </Link>
        </div>
      </div>
    </article>
  );
}
