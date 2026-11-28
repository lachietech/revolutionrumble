import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { useResource } from "../hooks/index.js";
import { Icon } from "../components/index.js";
import { date } from "../utils.js";

export function Home() {
  const tournaments = useResource("/api/tournaments");
  const upcoming = (tournaments.data || []).filter(
    (t) => t.status === "upcoming",
  );
  const next = upcoming[0];
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 60000);
    return () => clearInterval(timer);
  }, []);
  const days = next
    ? Math.max(
        0,
        Math.ceil((new Date(next.startDate || next.date) - now) / 86400000),
      )
    : null;
  return (
    <>
      <section className="hero">
        <div className="hero-copy">
          <h1>
            Bowl bold.
            <br />
            <span>Make noise.</span>
          </h1>
          <p>
            Big frames. Fierce competition. Your next personal best.
            <br className="desktop-only" /> Find your place on the regional
            tenpin tour.
          </p>
          <div className="actions">
            <Link
              className="button"
              to={next ? `/events/${next._id}` : "/events"}
            >
              {next ? "Discover the next event" : "Explore the tour calendar"}{" "}
              <Icon />
            </Link>
            {next && (
              <Link className="text-link" to="/events">
                View tour calendar <Icon />
              </Link>
            )}
          </div>
          <div className="hero-footnote">
            <span>Built for bowlers.</span>
            <span>Powered by competition.</span>
          </div>
        </div>
        <div className="hero-visual">
          <div className="hero-lines" aria-hidden="true" />
          <img
            src="/static/images/rumble-logo.webp"
            width="1100"
            height="811"
            fetchPriority="high"
            decoding="async"
            alt="Revolution Rumble Tenpin Tour"
            className="hero-logo"
          />
          <div className="next-event">
            <span className="eyebrow">Next on the tour</span>
            {next ? (
              <>
                <strong>
                  <Link to={`/events/${next._id}`}>
                    {next.name} <Icon />
                  </Link>
                </strong>
                <div>
                  <span>
                    {date(next.startDate || next.date)} · {next.location}
                  </span>
                  <b>
                    {days}
                    <small> days to go</small>
                  </b>
                </div>
              </>
            ) : (
              <>
                <strong>
                  {tournaments.loading
                    ? "Finding your next event…"
                    : "The next chapter is coming."}
                </strong>
                <Link to="/events">
                  Explore the tournament calendar <Icon />
                </Link>
              </>
            )}
          </div>
        </div>
      </section>
      <section className="partner-strip" aria-label="Tour partners">
        <span className="eyebrow">
          Good company.
          <br />
          Great competition.
        </span>
        {[
          [
            "Revolution Bowling Supplies - white logo.png",
            "Revolution Bowling Supplies",
          ],
          ["Loganlogo.png", "Logan City Tenpin"],
          ["ballinalogo.png", "Ballina"],
        ].map(([src, name]) => (
          <img
            key={src}
            src={`/static/images/${src}`}
            alt={name}
            loading="lazy"
          />
        ))}
      </section>
    </>
  );
}
