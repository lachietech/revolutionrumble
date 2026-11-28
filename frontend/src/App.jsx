import {
  BrowserRouter,
  Link,
  Navigate,
  Route,
  Routes,
  useLocation,
} from "react-router-dom";

import { legacyRoutes, LegacyRedirect } from "./legacy-routes.jsx";

import { Empty, Icon } from "./components/index.js";
import { Home } from "./pages/Home.jsx";
import { Events } from "./pages/Events.jsx";
import { EventDetails } from "./pages/EventDetails.jsx";
import { Squads } from "./pages/Squads.jsx";
import { Results } from "./pages/Results.jsx";
import { PlayerStats } from "./pages/PlayerStats.jsx";
import { Entry } from "./pages/Entry.jsx";
import { Hub } from "./pages/Hub.jsx";
import { Login } from "./pages/Login.jsx";
import { AccountRequest } from "./pages/AccountRequest.jsx";
import { AccountComplete } from "./pages/AccountComplete.jsx";
import { AccountSecurity } from "./pages/AccountSecurity.jsx";
import { AdminTournaments } from "./pages/AdminTournaments.jsx";
import { AdminRegistrations } from "./pages/AdminRegistrations.jsx";
import { AdminEmails } from "./pages/AdminEmails.jsx";
import { AdminResults } from "./pages/AdminResults.jsx";
import { SiteLayout } from "./layouts/SiteLayout.jsx";
import { AdminLayout } from "./layouts/AdminLayout.jsx";
import { ErrorBoundary } from "./components/ErrorBoundary.jsx";

function LegacyResults() {
  const location = useLocation();
  return new URLSearchParams(location.search).get("tab") === "stats" ? (
    <Navigate to="/player-stats" replace />
  ) : (
    <Results />
  );
}
export function AppRoutes() {
  return (
    <Routes>
      <Route element={<SiteLayout />}>
        {Object.entries(legacyRoutes).map(([path, to]) => (
          <Route key={path} path={path} element={<LegacyRedirect to={to} />} />
        ))}
        <Route index element={<Home />} />
        <Route path="events" element={<Events />} />
        <Route path="events/:id" element={<EventDetails />} />
        <Route path="enter" element={<Entry key="calendar" />} />
        <Route
          path="register"
          element={<Entry key="registration" registration />}
        />
        <Route path="squads" element={<Squads />} />
        <Route path="results" element={<LegacyResults />} />
        <Route path="player-stats" element={<PlayerStats />} />
        <Route
          path="playerstats"
          element={<Navigate to="/player-stats" replace />}
        />
        <Route
          path="bowlerstats"
          element={<Navigate to="/player-stats" replace />}
        />
        <Route path="bowler-hub" element={<Hub />} />
        <Route path="admin/login" element={<Login admin />} />
        <Route path="account/create" element={<AccountRequest setup />} />
        <Route path="account/recover" element={<AccountRequest />} />
        <Route
          path="account/setup"
          element={<AccountComplete key="setup" setup />}
        />
        <Route path="account/reset" element={<AccountComplete key="reset" />} />
        <Route path="account/security" element={<AccountSecurity />} />
        <Route path="admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="tournaments" replace />} />
          <Route path="tournaments" element={<AdminTournaments />} />
          <Route path="registrations" element={<AdminRegistrations />} />
          <Route path="results" element={<AdminResults />} />
          <Route path="email-templates" element={<AdminEmails />} />
        </Route>
        <Route
          path="*"
          element={
            <Empty
              title="This lane is out of play."
              action={
                <Link className="button" to="/">
                  Back to the tour <Icon />
                </Link>
              }
            >
              We couldn’t find that page. Let’s get you back on track.
            </Empty>
          }
        />
      </Route>
    </Routes>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AppRoutes />
      </BrowserRouter>
    </ErrorBoundary>
  );
}
