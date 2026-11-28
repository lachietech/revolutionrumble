import { Icon } from "../components/Icon.jsx";

export function AuthLayout({ admin = false, title, description, children }) {
  return (
    <div className="auth-layout">
      <div className="auth-copy">
        <p className="eyebrow">
          {admin ? "Tournament control" : "Your place on the tour"}
        </p>
        <h1>
          {admin ? (
            <>
              Behind every
              <br />
              <span>great game.</span>
            </>
          ) : (
            <>
              Your game.
              <br />
              <span>Your hub.</span>
            </>
          )}
        </h1>
        <p>
          {admin
            ? "Manage events, look after your bowlers, and keep the competition moving."
            : "Your entries, your progress, your next big moment. One account for your place on the tour."}
        </p>
        <ul className="benefits">
          {(admin
            ? [
                "Tournament and squad management",
                "Registration and payment tracking",
                "Live scoring and results",
              ]
            : [
                "Manage your tournament entries",
                "Keep your bowler profile up to date",
                "Follow your results across the tour",
              ]
          ).map((item) => (
            <li key={item}>
              <Icon name="check" />
              {item}
            </li>
          ))}
        </ul>
      </div>
      <section className="auth-card" aria-labelledby="auth-title">
        <p className="eyebrow">Revolution Rumble</p>
        <h2 id="auth-title">{title}</h2>
        <p>{description}</p>
        {children}
      </section>
    </div>
  );
}
