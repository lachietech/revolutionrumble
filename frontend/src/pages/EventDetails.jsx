import { useEffect } from "react";
import { applyMetadata, pageMetadata } from "../config/seo.js";
import { Link, useParams } from "react-router-dom";
import { useResource } from "../hooks/index.js";
import { Badge, Icon, PageHeader, Resource } from "../components/index.js";
import { date, money, registrationState, stagesOf } from "../utils.js";

export function EventDetails() {
  const { id } = useParams();
  const resource = useResource(`/api/tournaments/${id}`);
  const t = resource.data;
  useEffect(() => {
    if (t || resource.error)
      applyMetadata(
        document,
        pageMetadata(`/events/${id}`, {
          event: t,
          notFound:
            resource.error?.status === 404 || resource.error?.status === 400,
        }),
      );
  }, [id, t, resource.error]);
  const state = t && registrationState(t);
  return (
    <Resource resource={resource}>
      {t && (
        <>
          <Link className="back-link" to="/events">
            ← Back to events
          </Link>
          <PageHeader
            title={t.name}
            action={
              <Badge tone={state.open ? "success" : ""}>{state.label}</Badge>
            }
          >
            {t.location} · {date(t.startDate || t.date)}
            {t.endDate && t.endDate !== t.startDate
              ? ` – ${date(t.endDate)}`
              : ""}
          </PageHeader>
          <div className="split-layout">
            <div>
              <section className="panel">
                <h2>The tournament</h2>
                <p className="preserve-lines">
                  {t.description ||
                    "Join the competition and make your mark on the tour."}
                </p>
                <div className="metric-grid">
                  <div>
                    <strong>{money(t.entryFee)}</strong>
                    <span>Entry fee</span>
                  </div>
                  <div>
                    <strong>
                      {t.format?.useHandicap ? "Handicap" : "Scratch"}
                    </strong>
                    <span>Scoring format</span>
                  </div>
                  <div>
                    <strong>{t.maxParticipants || "Open"}</strong>
                    <span>Field capacity</span>
                  </div>
                </div>
              </section>
              <section className="panel">
                <h2>How it plays out</h2>
                <ol className="stage-list">
                  {stagesOf(t).map((stage, index) => (
                    <li key={index}>
                      <span className="stage-number">{index + 1}</span>
                      <div>
                        <h3>{stage.name}</h3>
                        <p>
                          {stage.type.replaceAll("_", " ")} · {stage.games}{" "}
                          games
                          {stage.advancingBowlers
                            ? ` · Top ${stage.advancingBowlers} advance`
                            : ""}
                        </p>
                        {stage.description && <p>{stage.description}</p>}
                      </div>
                    </li>
                  ))}
                </ol>
              </section>
            </div>
            <aside className="panel sticky">
              <p className="eyebrow">Make it official</p>
              <h2>Your next big game.</h2>
              <p>
                {state.open
                  ? "Choose your squads and secure your tournament entry."
                  : state.label}
              </p>
              {state.open && (
                <Link className="button full" to={`/register?tournament=${id}`}>
                  Enter tournament <Icon />
                </Link>
              )}
              <Link
                className="button secondary full"
                to={`/squads?tournament=${id}`}
              >
                View squad lists
              </Link>
              <Link className="text-link" to={`/results?tournament=${id}`}>
                Tournament results <Icon />
              </Link>
              {t.registrationDeadline && (
                <p className="small">
                  Entries close {date(t.registrationDeadline)}.
                </p>
              )}
              <hr />
              <h3>Payment details</h3>
              <p className="preserve-lines">{t.paymentInstructions}</p>
            </aside>
          </div>
        </>
      )}
    </Resource>
  );
}
