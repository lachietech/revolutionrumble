import { Icon } from "../components/Icon.jsx";

export function AuthLayout({ title, description, children }) {
  return (
    <div className="auth-layout">
      <div className="auth-copy">
        <p className="eyebrow">Your place on the tour</p>
        <h1>
          Your game.
          <br />
          <span>Your hub.</span>
        </h1>
        <p>
          Your entries, your progress, your next big moment. One account for
          your place on the tour.
        </p>
        <ul className="benefits">
          {[
            "Manage your tournament entries",
            "Keep your bowler profile up to date",
            "Follow your results across the tour",
          ].map((item) => (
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
