import { Navigate, useLocation } from "react-router-dom";

export const legacyRoutes = {
  "index.html": "/",
  "register.html": "/register",
  "events.html": "/events",
  "results.html": "/results",
  "squads.html": "/squads",
  "bowlerstats.html": "/player-stats",
  "bowler-hub.html": "/bowler-hub",
  "admin-login.html": "/admin/login",
  "admin-tournaments.html": "/admin/tournaments",
  "admin-registrations.html": "/admin/registrations",
  "admin-results.html": "/admin/results",
  "admin/admin-email-templates.html": "/admin/email-templates",
};

export function LegacyRedirect({ to }) {
  const { search } = useLocation();
  return <Navigate to={to + search} replace />;
}
