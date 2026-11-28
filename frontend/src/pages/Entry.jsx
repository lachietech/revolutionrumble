import { Navigate } from "react-router-dom";
import { useResource } from "../hooks/index.js";
import { Resource } from "../components/index.js";
import { Login } from "./Login.jsx";
import { Register } from "./Register.jsx";

// General entry links go to the calendar. Event-specific links keep their
// selected tournament, but never load the entry form before authentication.
export function Entry({ registration = false }) {
  const session = useResource("/api/bowlers/session");
  const profile = useResource(
    registration && session.data?.authenticated
      ? `/api/bowlers/${session.data.bowlerId}`
      : null,
  );
  return (
    <Resource resource={session}>
      {session.data?.authenticated ? (
        registration ? (
          <Resource resource={profile}>
            {profile.data && (
              <Register
                key={session.data.bowlerId}
                profile={profile.data}
                onAuthRequired={session.reload}
              />
            )}
          </Resource>
        ) : (
          <Navigate to="/events" replace />
        )
      ) : (
        <Login entry onSuccess={session.reload} />
      )}
    </Resource>
  );
}
