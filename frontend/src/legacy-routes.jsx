import { Navigate, useLocation } from "react-router-dom";

export const legacyRoutes = {
  "index.html": "/",
  "register.html": "/register",
  "events.html": "/events",
  "results.html": "/results",
  "squads.html": "/squads",
  "bowlerstats.html": "/player-stats",
  "bowler-hub.html": "/bowler-hub",
};

export function LegacyRedirect({ to }) {
  const { search } = useLocation();
  return <Navigate to={to + search} replace />;
}
