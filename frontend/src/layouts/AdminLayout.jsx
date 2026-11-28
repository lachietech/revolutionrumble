import { Link, NavLink, Navigate, Outlet, useLocation } from "react-router-dom";
import { api, resetCsrf } from "../api.js";

import { useAction, useResource } from "../hooks/index.js";
import { Notice, Resource } from "../components/index.js";

export function AdminLayout() {
  const location = useLocation();
  const session = useResource(
    `/api/admin/session?path=${encodeURIComponent(location.pathname)}`,
  );
  const action = useAction();
  return (
    <Resource resource={session}>
      {session.data?.authenticated ? (
        <>
          <div className="admin-nav">
            <span className="eyebrow">Tour control</span>
            <nav aria-label="Admin navigation">
              {[
                ["tournaments", "Tournaments"],
                ["registrations", "Registrations"],
                ["results", "Scoring"],
                ["email-templates", "Emails"],
              ].map(([path, label]) => (
                <NavLink key={path} to={`/admin/${path}`}>
                  {label}
                </NavLink>
              ))}
            </nav>
            <Link className="text-link" to="/account/security">
              Account security
            </Link>
            <button
              className="text-link"
              disabled={action.busy}
              onClick={() =>
                action.run(async () => {
                  await api("/api/auth/logout", { method: "POST" });
                  resetCsrf();
                  session.reload();
                })
              }
            >
              Sign out
            </button>
          </div>
          <Notice message={action.message} />
          <Outlet />
        </>
      ) : (
        session.data && <Navigate to="/admin/login" replace />
      )}
    </Resource>
  );
}
